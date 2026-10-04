/**
 * Debug Bridge Client — runs inside Lettera's webview (dev mode only).
 *
 * Connects to the Vite plugin's WebSocket relay server and handles
 * JSON-RPC commands against the live Zustand store, TipTap editor, and DOM.
 */

import { useAppStore } from "@/stores/app-store";
import { perfMonitor } from "./perf-monitor";
import { audioManager } from "@/lib/audio";

// ── Types ────────────────────────────────────────────────

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id: number | string | null;
  method: string;
  params?: Record<string, unknown>;
};

// ── Module state ─────────────────────────────────────────

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPerfReport = false;

const errorBuffer: Array<{
  level: string;
  message: string;
  stack?: string;
  timestamp: string;
}> = [];
const MAX_ERROR_BUFFER = 200;

// ── Internal helpers ─────────────────────────────────────

function pushError(level: string, message: string, stack?: string) {
  const entry = { level, message, stack, timestamp: new Date().toISOString() };
  errorBuffer.push(entry);
  if (errorBuffer.length > MAX_ERROR_BUFFER) errorBuffer.shift();
  // Stream to CLI clients as a notification
  sendNotification("errors.event", entry);
}

function sendNotification(method: string, params: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ jsonrpc: "2.0", method, params }));
  }
}

function sendResponse(id: number | string | null, result: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ jsonrpc: "2.0", id, result }));
  }
}

function sendError(
  id: number | string | null,
  code: number,
  message: string,
) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }));
  }
}

/** Resolve a dotted path like "settings.themeMode" on an object. */
function getPath(obj: unknown, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/** Strip functions and non-serializable values from an object for JSON transport. */
function safeSerialize(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "function") return "[Function]";
  if (typeof obj !== "object") return obj;
  if (obj instanceof Error)
    return { message: obj.message, stack: obj.stack };
  if (Array.isArray(obj)) return obj.map(safeSerialize);

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(
    obj as Record<string, unknown>,
  )) {
    if (typeof value === "function") continue; // skip store actions
    try {
      result[key] = safeSerialize(value);
    } catch {
      result[key] = "[Unserializable]";
    }
  }
  return result;
}

// ── Method handlers ──────────────────────────────────────

const handlers: Record<
  string,
  (params: Record<string, unknown>) => unknown
> = {
  // ── State ──────────────────────────────────────────────
  "state.get": () => safeSerialize(useAppStore.getState()),

  "state.get_path": (params) => {
    const path = params.path as string;
    if (!path) throw new Error("Missing 'path' parameter");
    return safeSerialize(getPath(useAppStore.getState(), path));
  },

  // ── Actions ────────────────────────────────────────────
  "action.call": (params) => {
    const name = params.name as string;
    if (!name) throw new Error("Missing 'name' parameter");
    const state = useAppStore.getState();
    const fn = (state as unknown as Record<string, unknown>)[name];
    if (typeof fn !== "function")
      throw new Error(`Unknown action: ${name}`);
    const args = (params.args as unknown[]) ?? [];
    (fn as (...a: unknown[]) => void)(...args);
    return { ok: true, action: name };
  },

  "action.batch": (params) => {
    const actions = params.actions as Array<{
      name: string;
      args?: unknown[];
    }>;
    if (!Array.isArray(actions)) throw new Error("Missing 'actions' array");
    const results: unknown[] = [];
    for (const action of actions) {
      const fn = (useAppStore.getState() as unknown as Record<string, unknown>)[
        action.name
      ];
      if (typeof fn !== "function")
        throw new Error(`Unknown action: ${action.name}`);
      (fn as (...a: unknown[]) => void)(...(action.args ?? []));
      results.push({ action: action.name, ok: true });
    }
    return results;
  },

  // ── Editor ─────────────────────────────────────────────
  "editor.get_html": () => {
    const editor = useAppStore.getState().editor;
    if (!editor) throw new Error("No active editor");
    return editor.getHTML();
  },

  "editor.get_text": () => {
    const editor = useAppStore.getState().editor;
    if (!editor) throw new Error("No active editor");
    return editor.getText();
  },

  "editor.command": (params) => {
    const editor = useAppStore.getState().editor;
    if (!editor) throw new Error("No active editor");
    const cmd = params.command as string;
    if (!cmd) throw new Error("Missing 'command' parameter");
    const args = params.args as Record<string, unknown> | undefined;
    const fn = (editor.commands as Record<string, unknown>)[cmd];
    if (typeof fn !== "function")
      throw new Error(`Unknown editor command: ${cmd}`);
    const result = args
      ? (fn as (a: unknown) => unknown)(args)
      : (fn as () => unknown)();
    return result;
  },

  "editor.info": () => {
    const editor = useAppStore.getState().editor;
    if (!editor) throw new Error("No active editor");
    const { state: editorState } = editor;
    return {
      wordCount: editor.storage.characterCount?.words?.() ?? 0,
      characterCount: editor.storage.characterCount?.characters?.() ?? 0,
      selection: {
        from: editorState.selection.from,
        to: editorState.selection.to,
        empty: editorState.selection.empty,
      },
      isFocused: editor.isFocused,
    };
  },

  // ── DOM ────────────────────────────────────────────────
  "dom.query": (params) => {
    const selector = params.selector as string;
    if (!selector) throw new Error("Missing 'selector' parameter");
    const elements = document.querySelectorAll(selector);
    return { count: elements.length, exists: elements.length > 0 };
  },

  "dom.query_text": (params) => {
    const selector = params.selector as string;
    if (!selector) throw new Error("Missing 'selector' parameter");
    const elements = document.querySelectorAll(selector);
    return Array.from(elements).map(
      (el) => el.textContent?.trim() ?? "",
    );
  },

  "dom.query_attrs": (params) => {
    const selector = params.selector as string;
    const attr = params.attr as string;
    if (!selector) throw new Error("Missing 'selector' parameter");
    const elements = document.querySelectorAll(selector);
    if (attr) {
      return Array.from(elements).map((el) => el.getAttribute(attr));
    }
    return Array.from(elements).map((el) => {
      const attrs: Record<string, string> = {};
      for (const a of el.attributes) attrs[a.name] = a.value;
      return attrs;
    });
  },

  "dom.classes": (params) => {
    const selector = params.selector as string;
    if (!selector) throw new Error("Missing 'selector' parameter");
    const el = document.querySelector(selector);
    if (!el) return null;
    return Array.from(el.classList);
  },

  // ── Events ─────────────────────────────────────────────
  "event.click": (params) => {
    const selector = params.selector as string;
    if (!selector) throw new Error("Missing 'selector' parameter");
    const el = document.querySelector(selector);
    if (!el) throw new Error(`Element not found: ${selector}`);
    (el as HTMLElement).click();
    return { clicked: selector };
  },

  "event.type": (params) => {
    const text = params.text as string;
    if (!text) throw new Error("Missing 'text' parameter");
    const active = document.activeElement;
    if (!active) throw new Error("No focused element");
    for (const char of text) {
      active.dispatchEvent(
        new KeyboardEvent("keydown", { key: char, bubbles: true }),
      );
      active.dispatchEvent(
        new KeyboardEvent("keypress", { key: char, bubbles: true }),
      );
      active.dispatchEvent(
        new InputEvent("input", {
          data: char,
          inputType: "insertText",
          bubbles: true,
        }),
      );
      active.dispatchEvent(
        new KeyboardEvent("keyup", { key: char, bubbles: true }),
      );
    }
    return { typed: text.length };
  },

  "event.keypress": (params) => {
    const combo = params.key as string;
    if (!combo) throw new Error("Missing 'key' parameter");
    const parts = combo.split("+");
    const key = parts.pop()!;
    const opts: KeyboardEventInit = {
      key,
      bubbles: true,
      metaKey: parts.includes("Meta") || parts.includes("Cmd"),
      ctrlKey: parts.includes("Control") || parts.includes("Ctrl"),
      shiftKey: parts.includes("Shift"),
      altKey: parts.includes("Alt"),
    };
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(new KeyboardEvent("keydown", opts));
    target.dispatchEvent(new KeyboardEvent("keyup", opts));
    return { key: combo };
  },

  "event.focus": (params) => {
    const selector = params.selector as string;
    if (!selector) throw new Error("Missing 'selector' parameter");
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) throw new Error(`Element not found: ${selector}`);
    el.focus();
    return { focused: selector };
  },

  // ── Errors ─────────────────────────────────────────────
  "errors.recent": () => [...errorBuffer],

  "errors.clear": () => {
    errorBuffer.length = 0;
    return { cleared: true };
  },

  // ── Debug ──────────────────────────────────────────────
  "debug.performance": () => ({
    memory:
      (performance as unknown as Record<string, unknown>).memory ?? null,
    timing: {
      navigationStart: performance.timeOrigin,
      now: performance.now(),
    },
  }),

  // ── Audio ──────────────────────────────────────────────
  /** The typing-sound engine: context state and rate, loaded pack, volume. */
  "audio.state": () => audioManager.getDebugState(),

  // ── Health ─────────────────────────────────────────────
  "health.check": () => ({
    connected: true,
    store: typeof useAppStore.getState === "function",
    editor: useAppStore.getState().editor != null,
    tabs: useAppStore.getState().tabs.length,
    errors: errorBuffer.length,
    timestamp: new Date().toISOString(),
  }),

  "window.reload": () => {
    setTimeout(() => {
      window.location.reload();
    }, 100);
    return { reloading: true };
  },

  "perf.get_metrics": () => {
    return perfMonitor.getMetrics();
  },
};

// ── Message handler ──────────────────────────────────────

function handleMessage(data: string) {
  let request: JsonRpcRequest;
  try {
    request = JSON.parse(data);
  } catch {
    return; // Ignore invalid JSON
  }

  if (!request.method || request.jsonrpc !== "2.0") return;

  const handler = handlers[request.method];
  if (!handler) {
    sendError(request.id, -32601, `Method not found: ${request.method}`);
    return;
  }

  try {
    const result = handler(request.params ?? {});
    sendResponse(request.id, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    sendError(request.id, -32603, message);
  }
}

// ── Error hooks ──────────────────────────────────────────

function installErrorHooks() {
  // Intercept console.error (runs after crash-reporter's override)
  const prevConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    prevConsoleError.apply(console, args);
    const message = args
      .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
      .join(" ");
    pushError("error", message);
  };

  // Capture uncaught errors
  window.addEventListener("error", (event) => {
    pushError("uncaught", event.message, event.error?.stack);
  });

  // Capture unhandled rejections
  window.addEventListener("unhandledrejection", (event) => {
    const message =
      event.reason?.message ?? String(event.reason ?? "Unknown rejection");
    pushError("rejection", message, event.reason?.stack);
  });
}

// ── WebSocket connection ─────────────────────────────────

function connect() {
  const port = parseInt(
    // In the webview we can't read process.env, but the port is hardcoded to match the plugin
    "9898",
    10,
  );

  ws = new WebSocket(`ws://localhost:${port}`);

  ws.onopen = () => {
    console.log("[debug-bridge] Connected to relay server");
    // Identify as the webview client
    ws!.send(JSON.stringify({ __role: "webview" }));

    // Flush any buffered perf report that arrived before the WS was open
    if (pendingPerfReport) {
      pendingPerfReport = false;
      sendNotification("perf.report", perfMonitor.getMetrics());
    }
  };

  ws.onmessage = (event) => {
    handleMessage(event.data as string);
  };

  ws.onclose = () => {
    console.log("[debug-bridge] Disconnected, reconnecting in 2s...");
    ws = null;
    reconnectTimer = setTimeout(connect, 2000);
  };

  ws.onerror = () => {
    // Will trigger onclose automatically
  };
}

// ── Public API ───────────────────────────────────────────

export function initDebugBridge() {
  console.log("[debug-bridge] Initializing debug bridge (dev mode)");
  installErrorHooks();
  connect();
}

export function destroyDebugBridge() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (ws) ws.close();
  ws = null;
}

export function sendPerformanceReport() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    sendNotification("perf.report", perfMonitor.getMetrics());
  } else {
    // WebSocket not connected yet — buffer and flush in onopen
    pendingPerfReport = true;
  }
}
