import { useAppStore, type AppSettings } from "@/stores/app-store";
import type { LogicalPosition, WindowOptions } from "@tauri-apps/api/window";
import type { SettingsTabId } from "@/components/settings/SettingsTabs";

export const SETTINGS_WINDOW_LABEL = "settings";
export const SETTINGS_WINDOW_PARAM = "window";
export const SETTINGS_WINDOW_TAB_PARAM = "tab";
export const SETTINGS_CHANGED_EVENT = "settings://changed";
export const SETTINGS_OPEN_TAB_EVENT = "settings://open-tab";

export interface SettingsChangedPayload {
  source: string;
  settings: AppSettings;
}

export function isSettingsWindow(
  windowLabel: string | null | undefined,
  search = typeof window === "undefined" ? "" : window.location.search,
): boolean {
  if (windowLabel === SETTINGS_WINDOW_LABEL) return true;
  return new URLSearchParams(search).get(SETTINGS_WINDOW_PARAM) === SETTINGS_WINDOW_LABEL;
}

export function getSettingsWindowInitialTab(
  search = typeof window === "undefined" ? "" : window.location.search,
): SettingsTabId | null {
  const value = new URLSearchParams(search).get(SETTINGS_WINDOW_TAB_PARAM);
  if (!value) return null;
  return value as SettingsTabId;
}

export function getSettingsWindowUrl(
  currentUrl = typeof window === "undefined"
    ? "/"
    : `${window.location.pathname}${window.location.search}`,
  initialTab?: SettingsTabId,
): string {
  const url = new URL(currentUrl, "http://lettera.local");
  url.searchParams.set(SETTINGS_WINDOW_PARAM, SETTINGS_WINDOW_LABEL);
  if (initialTab) {
    url.searchParams.set(SETTINGS_WINDOW_TAB_PARAM, initialTab);
  } else {
    url.searchParams.delete(SETTINGS_WINDOW_TAB_PARAM);
  }
  return `${url.pathname}${url.search}`;
}

type SettingsWindowOptions = WindowOptions & { url: string };

function getSettingsWindowOptions(
  trafficLightPosition: LogicalPosition,
  initialTab?: SettingsTabId,
): SettingsWindowOptions {
  return {
    url: getSettingsWindowUrl(undefined, initialTab),
    title: "Impostazioni",
    width: 860,
    height: 640,
    minWidth: 760,
    minHeight: 520,
    center: true,
    focus: true,
    resizable: true,
    decorations: true,
    titleBarStyle: "overlay" as const,
    trafficLightPosition,
    hiddenTitle: true,
    transparent: true,
    shadow: true,
    preventOverflow: true,
  };
}

export async function openSettingsWindow(initialTab?: SettingsTabId): Promise<void> {
  try {
    const [{ WebviewWindow }, { LogicalPosition }] = await Promise.all([
      import("@tauri-apps/api/webviewWindow"),
      import("@tauri-apps/api/window"),
    ]);
    const existing = await WebviewWindow.getByLabel(SETTINGS_WINDOW_LABEL);

    if (existing) {
      await existing.show();
      await existing.setFocus();
      if (initialTab) {
        const { emitTo } = await import("@tauri-apps/api/event");
        await emitTo(SETTINGS_WINDOW_LABEL, SETTINGS_OPEN_TAB_EVENT, initialTab);
      }
      return;
    }

    const webview = new WebviewWindow(
      SETTINGS_WINDOW_LABEL,
      getSettingsWindowOptions(new LogicalPosition(14, 16), initialTab),
    );
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const settle = (callback: () => void) => {
        if (settled) return;
        settled = true;
        callback();
      };

      void webview.once("tauri://created", () => settle(resolve));
      void webview.once("tauri://error", (event) =>
        settle(() => reject(event.payload ?? new Error("Failed to create settings window"))),
      );
    });
    await webview.setFocus();
  } catch (err) {
    console.error("Failed to open settings window, falling back to dialog:", err);
    if (initialTab) {
      useAppStore.getState().setSettingsInitialTab(initialTab);
    }
    useAppStore.getState().setSettingsOpen(true);
  }
}
