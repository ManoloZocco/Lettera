import { error as logError, warn, info } from "@tauri-apps/plugin-log";
import { invoke } from "@tauri-apps/api/core";

// ── Ring buffer for recent logs (kept in memory for crash reports) ────

const MAX_LOG_ENTRIES = 150;
const logRing: string[] = [];

function pushLog(level: string, message: string) {
  const ts = new Date().toISOString();
  logRing.push(`[${ts}] [${level}] ${message}`);
  if (logRing.length > MAX_LOG_ENTRIES) {
    logRing.shift();
  }
}

// ── Public API ────────────────────────────────────────────────────────

/** Log an error to both Tauri log file and in-memory ring buffer. */
export function logCrashError(message: string, stack?: string) {
  const full = stack ? `${message}\n${stack}` : message;
  pushLog("ERROR", full);
  logError(full).catch(() => {});
}

/** Log a warning. */
export function logCrashWarn(message: string) {
  pushLog("WARN", message);
  warn(message).catch(() => {});
}

/** Log info. */
export function logCrashInfo(message: string) {
  pushLog("INFO", message);
  info(message).catch(() => {});
}

/** Returns the in-memory recent log entries. */
export function getRecentLogs(): string[] {
  return [...logRing];
}

// ── Install global error handlers ─────────────────────────────────────

let installed = false;

export function installGlobalErrorHandlers() {
  if (installed) return;
  installed = true;

  // Uncaught JS errors
  window.addEventListener("error", (event) => {
    const message = event.error?.message ?? event.message ?? "Unknown error";
    const stack = event.error?.stack ?? `at ${event.filename}:${event.lineno}:${event.colno}`;
    logCrashError(`[Uncaught] ${message}`, stack);
  });

  // Unhandled promise rejections
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const message = reason?.message ?? String(reason ?? "Unknown rejection");
    const stack = reason?.stack ?? "";
    logCrashError(`[UnhandledRejection] ${message}`, stack);
  });

  // Log console.error calls to the ring buffer
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    originalConsoleError.apply(console, args);
    const message = args.map((a) =>
      typeof a === "string" ? a : JSON.stringify(a, null, 2)
    ).join(" ");
    pushLog("ERROR", message);
    logError(message).catch(() => {});
  };

  logCrashInfo("Global error handlers installed");
}

// ── Crash report builder ──────────────────────────────────────────────

export interface CrashReport {
  timestamp: string;
  appVersion: string;
  systemInfo: string;
  recentLogs: string;
  backendLogs: string;
  error?: {
    message: string;
    stack: string;
    componentStack?: string;
  };
}

/**
 * Builds a comprehensive crash report optimized for AI-assisted debugging.
 * Collects: system info, recent in-memory logs, backend log file tail, and the triggering error.
 */
export async function buildCrashReport(error?: {
  message: string;
  stack: string;
  componentStack?: string;
}): Promise<CrashReport> {
  let systemInfo = "unknown";
  let backendLogs = "";

  try {
    systemInfo = await invoke<string>("get_system_info");
  } catch {
    systemInfo = `os: ${navigator.platform}, userAgent: ${navigator.userAgent}`;
  }

  try {
    backendLogs = await invoke<string>("read_crash_logs", { maxLines: 100 });
  } catch {
    backendLogs = "(could not read backend logs)";
  }

  return {
    timestamp: new Date().toISOString(),
    appVersion: "__APP_VERSION__", // replaced at build time or read from package
    systemInfo,
    recentLogs: getRecentLogs().join("\n"),
    backendLogs,
    error,
  };
}

/**
 * Formats a CrashReport into a single string optimized for pasting into
 * an AI chat (Claude, ChatGPT, etc.) for debugging.
 */
export function formatCrashReportForClipboard(report: CrashReport): string {
  const sections: string[] = [
    "# Lettera Crash Report",
    "",
    `**Timestamp:** ${report.timestamp}`,
    `**App Version:** ${report.appVersion}`,
    "",
    "## System Info",
    "```",
    report.systemInfo,
    "```",
  ];

  if (report.error) {
    sections.push(
      "",
      "## Error",
      "```",
      report.error.message,
      "```",
      "",
      "## Stack Trace",
      "```",
      report.error.stack,
      "```",
    );

    if (report.error.componentStack) {
      sections.push(
        "",
        "## Component Stack (React)",
        "```",
        report.error.componentStack,
        "```",
      );
    }
  }

  sections.push(
    "",
    "## Recent Frontend Logs",
    "```",
    report.recentLogs || "(empty)",
    "```",
    "",
    "## Backend Logs (tail)",
    "```",
    report.backendLogs || "(empty)",
    "```",
  );

  return sections.join("\n");
}
