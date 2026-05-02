import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useAppStore } from "@/stores/app-store";
import { saveCurrentDocument, writeFile } from "@/lib/tauri";
import { openSettingsWindow } from "@/lib/settings-window";

interface MenuCommandPayload {
  id: string;
}

/**
 * Registers a listener for `menu://command` events emitted by the native
 * Tauri menu bar and dispatches them to existing app-store actions.
 *
 * Call once from the main window (label === "main"). Returns an `unlisten`
 * function that must be invoked on teardown.
 */
export async function initMenuBridge(): Promise<UnlistenFn> {
  return listen<MenuCommandPayload>("menu://command", async (evt) => {
    const id = evt.payload?.id;
    if (!id) return;

    try {
      await dispatchMenuCommand(id);
    } catch (err) {
      console.error(`[menu-bridge] ${id} failed:`, err);
    }
  });
}

async function dispatchMenuCommand(id: string): Promise<void> {
  const store = useAppStore.getState();

  switch (id) {
    // ── File ────────────────────────────────────────────────
    case "file.new":
      store.newFile();
      return;

    case "file.open":
    case "file.import": {
      const [{ handleOpenOrImportFlow }, i18nMod] = await Promise.all([
        import("@/lib/import"),
        import("i18next"),
      ]);
      await handleOpenOrImportFlow(i18nMod.default.t.bind(i18nMod.default));
      return;
    }

    case "file.open-folder": {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({ directory: true });
      if (!selected) return;
      const path = selected as string;
      const { readDirectory } = await import("@/lib/tauri");
      useAppStore.getState().setCurrentFolder(path);
      const tree = await readDirectory(path);
      useAppStore.getState().setFileTree(tree);
      try {
        const { loadProjectManifest } = await import("@/lib/binder");
        const manifest = await loadProjectManifest(path);
        if (manifest) {
          await useAppStore.getState().openProject(path, manifest);
        }
      } catch {
        // Not a project — fine.
      }
      return;
    }

    case "file.save":
      await saveCurrentDocument();
      return;

    case "file.save-as": {
      const state = useAppStore.getState();
      if (!state.editor) return;
      const [{ save: saveDialog }, { htmlToMarkdown }] = await Promise.all([
        import("@tauri-apps/plugin-dialog"),
        import("@/lib/markdown"),
      ]);
      const title = state.documentTitle || "Untitled";
      const path = await saveDialog({
        filters: [{ name: "Markdown", extensions: ["md"] }],
        defaultPath: `${title}.md`,
      });
      if (!path) return;
      const md = htmlToMarkdown(state.editor.getHTML());
      await writeFile(path, md);
      return;
    }

    case "file.close-tab": {
      const { activeTabId, safeCloseTab } = useAppStore.getState();
      if (activeTabId) await safeCloseTab(activeTabId);
      return;
    }

    case "file.export": {
      // No single "export" store action exists; expose a hook the app can
      // listen to (e.g. to surface an export dialog / command palette).
      window.dispatchEvent(new CustomEvent("lettera:menu-export"));
      return;
    }

    // ── Edit ────────────────────────────────────────────────
    case "edit.find":
      store.requestFind(false);
      return;
    case "edit.replace":
      store.requestFind(true);
      return;
    case "edit.goto-line":
      store.requestGoToLine();
      return;

    // ── View ────────────────────────────────────────────────
    case "view.toggle-sidebar":
      store.toggleSidebar();
      return;
    case "view.toggle-split":
      store.toggleSplit();
      return;
    case "view.typewriter":
      store.toggleTypewriterMode();
      return;
    case "view.focus":
      store.toggleFocusMode();
      return;
    case "view.distraction-free":
      store.toggleDistractionFree();
      return;
    case "view.dialogue-focus":
      store.toggleDialogueFocus();
      return;

    case "view.zoom-in": {
      const current = useAppStore.getState().settings.editorZoom;
      useAppStore.getState().setEditorZoom(current + 0.1);
      return;
    }
    case "view.zoom-out": {
      const current = useAppStore.getState().settings.editorZoom;
      useAppStore.getState().setEditorZoom(current - 0.1);
      return;
    }
    case "view.zoom-reset":
      store.resetEditorZoom();
      return;

    // ── Window / Help ───────────────────────────────────────
    case "window.settings":
      await openSettingsWindow();
      return;
    case "help.about":
      await openSettingsWindow("about");
      return;

    case "window.shortcuts":
    case "help.shortcuts":
      store.setShortcutsOpen(true);
      return;

    case "help.whats-new":
      store.setWhatsNewOpen(true);
      return;

    default:
      console.warn(`[menu-bridge] unhandled menu command: ${id}`);
  }
}
