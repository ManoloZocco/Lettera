import { useEffect, useRef, useState } from "react";
import "@/i18n"; // Initialize i18n — actual language changes go through the store
import { installGlobalErrorHandlers } from "@/lib/crash-reporter";
import { useTheme } from "@/hooks/useTheme";
import { useThemeScheduler } from "@/lib/hooks/useThemeScheduler";
import { useCloseGuard } from "@/hooks/useCloseGuard";
import { useBackup } from "@/hooks/useBackup";
import { useSync } from "@/hooks/useSync";
import { useAudio } from "@/hooks/useAudio";
import { useAppStore } from "@/stores/app-store";
import { loadSettings, saveSettings, loadJsonFile, saveJsonFile, getConfigDir, registerTrustedScope } from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";
import type { KeybindingsMap } from "@/lib/keybindings";
import type { SnippetsList } from "@/lib/snippets";
import type { WritingStats } from "@/lib/writing-stats";
import { applyRetention } from "@/lib/writing-stats";
import { cn } from "@/lib/utils";
import { Titlebar } from "@/components/titlebar/Titlebar";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { StartScreen } from "@/components/start-screen/StartScreen";
import { SplitContainer } from "@/components/editor/SplitContainer";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { CompileDialog } from "@/components/compile/CompileDialog";
import { ShortcutsPanel } from "@/components/editor/ShortcutsPanel";
import { CommandPalette } from "@/components/editor/CommandPalette";
import { WhatsNewDialog } from "@/components/dialogs/WhatsNewDialog";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { CURRENT_VERSION } from "@/content/release-notes";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "sonner";

/** Cached config dir path — resolved once on startup, never changes. */
let cachedConfigDir: string | null = null;

async function getConfigDirCached(): Promise<string> {
  if (!cachedConfigDir) {
    cachedConfigDir = await getConfigDir();
    // Register the config dir as trusted so atomicWriteFile (keybindings, snippets,
    // writing-stats) can bypass the TRUSTED_SCOPES security gate.
    registerTrustedScope(cachedConfigDir).catch(() => {});
  }
  return cachedConfigDir;
}

/**
 * Creates a debounced Zustand subscriber that auto-saves a store slice
 * to a JSON file in the config directory.
 */
function subscribeAutoSaveJson<T>(
  selector: (state: ReturnType<typeof useAppStore.getState>) => T,
  filename: string,
  guardRef: React.RefObject<boolean>,
) {
  let timer: ReturnType<typeof setTimeout>;
  const unsub = useAppStore.subscribe(selector, (data) => {
    if (!guardRef.current) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const dir = await getConfigDirCached();
        await saveJsonFile(joinPath(dir, filename), data);
      } catch (err) {
        console.error(`Failed to save ${filename}:`, err);
      }
    }, 500);
  });
  return () => { clearTimeout(timer); unsub(); };
}

// Install crash reporting handlers once at module load (before React renders)
installGlobalErrorHandlers();

export default function App() {
  // Initialize theme system
  useTheme();

  // Auto dark-mode schedule — must run AFTER useTheme() so it wins the last
  // write to `data-theme` when enabled, and restores the user's themeMode
  // choice when disabled.
  useThemeScheduler();

  // Initialize audio experience
  useAudio();

  // Guard against closing with unsaved changes
  useCloseGuard();

  // Periodic backup to user-configured folder
  useBackup();

  const configLoadedRef = useRef(false);
  const [configLoaded, setConfigLoaded] = useState(false);

  // Sync config to/from cloud folder (depends on configLoaded state to re-trigger after local load)
  useSync(configLoaded);

  // Listen for settings changes from external windows (Tauri v2)
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    async function setup() {
      const { listen } = await import("@tauri-apps/api/event");
      unlisten = await listen<import("@/stores/app-store").AppSettings>("settings-changed", (event) => {
        useAppStore.getState().syncSettings(event.payload);
      });
    }
    setup();
    return () => { if (unlisten) unlisten(); };
  }, []);

  // Load persisted settings on startup
  useEffect(() => {
    loadSettings()
      .then((saved) => {
        useAppStore.getState().loadSettings(saved);
        if (saved?.language) {
          useAppStore.getState().setLanguage(saved.language);
        }
      })
      .catch((err) => console.error("Failed to load settings:", err));
  }, []);

  // Load keybindings, snippets, and writing stats from config dir on startup
  useEffect(() => {
    async function loadConfigFiles() {
      try {
        const dir = await getConfigDirCached();

        const [keybindings, snippets, writingStats] = await Promise.all([
          loadJsonFile<KeybindingsMap>(joinPath(dir, "keybindings.json")),
          loadJsonFile<SnippetsList>(joinPath(dir, "snippets.json")),
          loadJsonFile<WritingStats>(joinPath(dir, "writing-stats.json")),
        ]);

        if (keybindings) {
          useAppStore.getState().setKeybindings(keybindings);
        }
        if (snippets) {
          useAppStore.getState().setSnippets(snippets);
        }
        if (writingStats) {
          // Apply retention on load to aggregate old daily records into monthly
          useAppStore.getState().setWritingStats(applyRetention(writingStats));
        }
      } catch (err) {
        console.error("Failed to load config files:", err);
      }

      // Mark loaded AFTER all config is set, so auto-save subscribers don't fire on initial hydration
      configLoadedRef.current = true;
      setConfigLoaded(true);
    }
    loadConfigFiles();
  }, []);

  // Auto-save settings, keybindings, and snippets on change (debounced, skips initial load)
  useEffect(() => {
    const unsubs = [
      subscribeAutoSaveJson((s) => s.settings, "settings.json", configLoadedRef),
      subscribeAutoSaveJson((s) => s.keybindings, "keybindings.json", configLoadedRef),
      subscribeAutoSaveJson((s) => s.snippets, "snippets.json", configLoadedRef),
      subscribeAutoSaveJson((s) => s.writingStats, "writing-stats.json", configLoadedRef),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, []);

  // Sync the editor zoom multiplier to the `--editor-zoom` CSS variable on
  // the document root. `globals.css` picks it up on `.ProseMirror` via the
  // `zoom` property, so the scale is scoped to the editor content only.
  const editorZoom = useAppStore((s) => s.settings.editorZoom);
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--editor-zoom",
      String(editorZoom ?? 1),
    );
  }, [editorZoom]);

  // Keep the existing settings auto-save via Tauri command (for Rust-side settings)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsub = useAppStore.subscribe(
      (state) => state.settings,
      (settings) => {
        if (!configLoadedRef.current) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          saveSettings(settings).catch((err) =>
            console.error("Failed to save settings:", err)
          );
        }, 500);
      }
    );
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, []);

  // Global shortcut to prevent Cmd+W from closing the window natively.
  // We ALWAYS want Cmd+W to close the active tab, and never the application window.
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        const { activeTabId, safeCloseTab } = useAppStore.getState();
        if (activeTabId) {
          safeCloseTab(activeTabId);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleGlobalKeyDown, { capture: true });
  }, []);

  // Global Mod+K opens the command palette, even when no editor is mounted
  // (Start Screen, image tabs, Card Mode without focus, etc.). We keep the
  // per-editor `view.commandPalette` keybinding as well — both call the same
  // store setter, so double-firing is a no-op.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const { commandPaletteVisible, setCommandPaletteVisible, setCommandPaletteInitialQuery } = useAppStore.getState();
        setCommandPaletteInitialQuery("");
        setCommandPaletteVisible(!commandPaletteVisible);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // First-launch-per-version: compare the saved `lastSeenVersion` against
  // the current build. We wait for `configLoaded` so we read the persisted
  // value (not the default `null`) before deciding.
  //
  // ── Logic ────────────────────────────────────────────────────────────
  //   lastSeen === null                → fresh install; set silently, no dialog.
  //   lastSeen !== null && !== current → user upgraded; open the dialog.
  //   lastSeen === current             → nothing to do.
  //
  // Uses a ref guard so it runs at most once per app launch.
  const whatsNewHandledRef = useRef(false);
  useEffect(() => {
    if (!configLoaded || whatsNewHandledRef.current) return;
    whatsNewHandledRef.current = true;

    const store = useAppStore.getState();
    const { lastSeenVersion } = store.settings;

    // Prefer the runtime Tauri version when available, otherwise fall back
    // to the compile-time constant. We resolve async but the outcome only
    // affects which version string we persist.
    const decide = (current: string) => {
      if (lastSeenVersion === null) {
        useAppStore.getState().setLastSeenVersion(current);
        return;
      }
      if (lastSeenVersion !== current) {
        useAppStore.getState().setWhatsNewOpen(true);
      }
    };

    import("@tauri-apps/api/app")
      .then((mod) => mod.getVersion())
      .then((v) => decide(v || CURRENT_VERSION))
      .catch(() => decide(CURRENT_VERSION));
  }, [configLoaded]);

  const tabCount = useAppStore((s) => s.tabs.length);
  const activeEditor = useAppStore((s) => s.editor);
  const commandPaletteVisible = useAppStore((s) => s.commandPaletteVisible);
  const setCommandPaletteVisible = useAppStore((s) => s.setCommandPaletteVisible);
  const commandPaletteInitialQuery = useAppStore((s) => s.commandPaletteInitialQuery);
  const setCommandPaletteInitialQuery = useAppStore((s) => s.setCommandPaletteInitialQuery);
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const focusMode = useAppStore((s) => s.focusMode);
  const focusModeOpacity = useAppStore((s) => s.settings.focusModeOpacity);
  const distractionFree = useAppStore((s) => s.distractionFree);
  const dialogueFocus = useAppStore((s) => s.dialogueFocus);
  const dfBackground = useAppStore((s) => s.settings.distractionFreeBackground);
  const newFile = useAppStore((s) => s.newFile);
  const onboardingSeen = useAppStore((s) => s.settings.onboardingSeen);

  // When skipStartScreen is enabled and no tabs exist, create one
  useEffect(() => {
    if (skipStartScreen && tabCount === 0) {
      newFile();
    }
  }, [skipStartScreen, tabCount, newFile]);

  const showEditor = tabCount > 0;

  // Edge-threshold reveal of chrome (titlebar / statusbar / sidebar) in distraction-free mode.
  // A mousemove listener toggles body-state classes when the cursor is within EDGE_THRESHOLD
  // of a window edge. Uses requestAnimationFrame to throttle state updates.
  const [dfReveal, setDfReveal] = useState({ top: false, bottom: false, left: false });
  useEffect(() => {
    if (!distractionFree) {
      setDfReveal({ top: false, bottom: false, left: false });
      return;
    }
    const EDGE_THRESHOLD = 24;
    let rafId: number | null = null;
    let pending: { x: number; y: number } | null = null;

    const flush = () => {
      rafId = null;
      if (!pending) return;
      const { x, y } = pending;
      pending = null;
      const next = {
        top: y <= EDGE_THRESHOLD,
        bottom: y >= window.innerHeight - EDGE_THRESHOLD,
        left: x <= EDGE_THRESHOLD,
      };
      setDfReveal((prev) =>
        prev.top === next.top && prev.bottom === next.bottom && prev.left === next.left
          ? prev
          : next,
      );
    };

    const onMouseMove = (e: MouseEvent) => {
      pending = { x: e.clientX, y: e.clientY };
      if (rafId === null) {
        rafId = requestAnimationFrame(flush);
      }
    };

    window.addEventListener("mousemove", onMouseMove);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [distractionFree]);

  return (
    <div
      className={cn(
        "flex flex-col h-screen overflow-hidden bg-background",
        typewriterMode && "typewriter-mode",
        focusMode && "focus-mode",
        dialogueFocus && "dialogue-focus",
        distractionFree && "distraction-free",
        distractionFree && dfReveal.top && "df-reveal-top",
        distractionFree && dfReveal.bottom && "df-reveal-bottom",
        distractionFree && dfReveal.left && "df-reveal-left",
      )}
      style={{ "--focus-dim-opacity": focusModeOpacity } as React.CSSProperties}
      {...(distractionFree && dfBackground !== "default" ? { "data-df-bg": dfBackground } : {})}
    >
      <Titlebar />

      <div className="flex flex-1 min-h-0">
        <Sidebar />

        <main className="flex-1 flex flex-col min-w-0" style={{ backgroundColor: "var(--background)" }}>
          <ErrorBoundary>
            {showEditor ? <SplitContainer /> : <StartScreen />}
          </ErrorBoundary>
        </main>
      </div>

      <ShortcutsPanel />
      <SettingsDialog />
      <CompileDialog />
      <WhatsNewDialog />
      <CommandPalette
        editor={activeEditor}
        visible={commandPaletteVisible}
        mode="dialog"
        initialQuery={commandPaletteInitialQuery}
        onClose={() => {
          setCommandPaletteVisible(false);
          setCommandPaletteInitialQuery("");
        }}
      />
      {/* Gated on configLoaded so we only decide AFTER persisted settings
          have hydrated — avoids a one-frame flash of the tour for returning
          users whose `onboardingSeen` is true on disk. */}
      {configLoaded && !onboardingSeen && <OnboardingTour />}
      <Toaster position="bottom-center" richColors closeButton />
    </div>
  );
}
