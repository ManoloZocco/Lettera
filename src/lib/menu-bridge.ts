import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useAppStore } from "@/stores/app-store";
import { writeDocumentFile, readClipboardText, saveCurrentDocument, writeClipboardText, registerTrustedScope } from "@/lib/tauri";
import { openSettingsWindow } from "@/lib/settings-window";
import { checkForUpdates } from "@/lib/updater";
import { buildCrashReport, formatCrashReportForClipboard } from "@/lib/crash-reporter";
import { NEW_FILE, getFileName, getFolderPath, stripExtension } from "@/lib/path-utils";

// Guard against macOS native menu key-repeat: accelerators re-fire every ~50ms
// while the key is held, just like JS keydown. Block zoom calls < 200ms apart.
let _lastZoomMs = 0;

interface MenuCommandPayload {
  id: string;
}

interface MenuEnabledUpdate {
  id: string;
  enabled: boolean;
}

interface MenuAvailabilityState {
  hasOpenTabs: boolean;
  hasEditor: boolean;
  hasProject: boolean;
  hasSidebarSurface: boolean;
  hasWorkspace: boolean;
  isCardMode: boolean;
  isImageTab: boolean;
  isSplit: boolean;
  canSave: boolean;
  canSaveAs: boolean;
  canTextEdit: boolean;
  canToggleCardMode: boolean;
  canUseWritingModes: boolean;
}

const MENU_IDS_BY_CAPABILITY = {
  hasSidebarSurface: [
    "view.toggleSidebar",
    "tools.statistics",
  ],
  hasOpenTabs: [
    "file.close-tab",
    "view.toggleSplit",
  ],
  hasWorkspace: [
    "tools.workspaceSearch",
  ],
  hasProject: [
    "file.compile",
  ],
  isSplit: [
    "view.splitOrientation",
  ],
  canSave: [
    "file.save",
  ],
  canSaveAs: [
    "file.save-as",
  ],
  canTextEdit: [
    "file.export",
    "edit.undo",
    "edit.redo",
    "edit.find",
    "edit.replace",
    "edit.gotoLine",
    "edit.duplicateSelection",
    "edit.pastePlainText",
    "format.bold",
    "format.italic",
    "format.underline",
    "format.strikethrough",
    "format.code",
    "format.highlight",
    "format.paragraph",
    "format.h1",
    "format.h2",
    "format.h3",
    "format.bulletList",
    "format.orderedList",
    "format.blockquote",
    "format.codeBlock",
    "format.alignLeft",
    "format.alignCenter",
    "format.alignRight",
    "format.alignJustify",
    "insert.table",
    "insert.horizontalRule",
    "insert.callout",
    "insert.footnote",
    "insert.mathInline",
    "insert.mathBlock",
    "insert.mermaidDiagram",
  ],
  canToggleCardMode: [
    "view.cardMode",
  ],
  canUseWritingModes: [
    "view.typewriter",
    "view.focus",
    "view.distractionFree",
    "view.dialogueFocus",
    "view.zoomIn",
    "view.zoomOut",
    "view.zoomReset",
  ],
} as const;

type MenuCapability = keyof typeof MENU_IDS_BY_CAPABILITY;

let lastMenuAvailabilitySignature: string | null = null;

function computeMenuAvailability(): MenuAvailabilityState {
  const state = useAppStore.getState();
  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
  const hasOpenTabs = state.tabs.length > 0;
  const hasWorkspace = Boolean(state.currentFolder);
  const hasSidebarSurface = hasWorkspace || hasOpenTabs;
  const isCardMode = Boolean(activeTab?.isCardMode);
  const isImageTab = Boolean(activeTab?.content?.startsWith("__IMAGE__"));
  const hasEditor = Boolean(state.editor);
  const canTextEdit = hasEditor && !isCardMode && !isImageTab;
  const canSave =
    canTextEdit &&
    state.isUnsaved &&
    Boolean(state.currentFile) &&
    state.currentFile !== NEW_FILE;
  const canSaveAs = canTextEdit;

  return {
    hasOpenTabs,
    hasEditor,
    hasProject: Boolean(state.activeProjectDir),
    hasSidebarSurface,
    hasWorkspace,
    isCardMode,
    isImageTab,
    isSplit: state.splitMode !== "none",
    canSave,
    canSaveAs,
    canTextEdit,
    canToggleCardMode: Boolean(activeTab) && !isImageTab,
    canUseWritingModes: hasOpenTabs && !isCardMode && !isImageTab,
  };
}

function buildMenuEnabledUpdates(availability: MenuAvailabilityState): MenuEnabledUpdate[] {
  return (Object.entries(MENU_IDS_BY_CAPABILITY) as Array<[MenuCapability, readonly string[]]>)
    .flatMap(([capability, ids]) =>
      ids.map((id) => ({
        id,
        enabled: availability[capability],
      })),
    );
}

async function syncNativeMenuAvailability(): Promise<void> {
  const availability = computeMenuAvailability();
  const updates = buildMenuEnabledUpdates(availability);
  const signature = JSON.stringify(updates);
  if (signature === lastMenuAvailabilitySignature) return;
  lastMenuAvailabilitySignature = signature;
  await invoke("update_menu_enabled", { updates });
}

function initMenuAvailabilitySync(): () => void {
  const unsubscribe = useAppStore.subscribe(
    (state) => ({
      tabs: state.tabs,
      activeTabId: state.activeTabId,
      editor: state.editor,
      splitMode: state.splitMode,
      activeProjectDir: state.activeProjectDir,
      currentFolder: state.currentFolder,
      isUnsaved: state.isUnsaved,
      currentFile: state.currentFile,
    }),
    () => {
      void syncNativeMenuAvailability().catch((err) => {
        console.error("[menu-bridge] menu availability sync failed:", err);
      });
    },
    { fireImmediately: true },
  );

  return () => {
    unsubscribe();
    lastMenuAvailabilitySignature = null;
  };
}

/**
 * Registers a listener for `menu://command` events emitted by the native
 * Tauri menu bar and dispatches them to existing app-store actions.
 *
 * Call once from the main window (label === "main"). Returns an `unlisten`
 * function that must be invoked on teardown.
 */
export async function initMenuBridge(): Promise<UnlistenFn> {
  const stopSync = initMenuAvailabilitySync();
  const unlisten = await listen<MenuCommandPayload>("menu://command", async (evt) => {
    const id = evt.payload?.id;
    if (!id) return;

    try {
      await dispatchMenuCommand(id);
    } catch (err) {
      console.error(`[menu-bridge] ${id} failed:`, err);
    }
  });

  return () => {
    stopSync();
    unlisten();
  };
}

async function dispatchMenuCommand(id: string): Promise<void> {
  const store = useAppStore.getState();

  switch (id) {
    // ── App / Window / Help ───────────────────────────────
    case "window.settings":
      await openSettingsWindow();
      return;

    case "window.shortcuts":
      store.setShortcutsOpen(true);
      return;

    case "help.whatsNew":
      store.setWhatsNewOpen(true);
      return;

    case "help.checkForUpdates":
      await checkForUpdates({ channel: store.settings.updateChannel });
      return;

    case "help.about":
      await openSettingsWindow("about");
      return;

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
      const [{ save: saveDialog }, { composeMarkdownFile, htmlToMarkdown }, { getSaveDialogFilters }, i18nMod] = await Promise.all([
        import("@tauri-apps/plugin-dialog"),
        import("@/lib/markdown"),
        import("@/lib/document-formats"),
        import("i18next"),
      ]);
      const title = state.documentTitle || "Untitled";
      const path = await saveDialog({
        filters: getSaveDialogFilters(i18nMod.default.t.bind(i18nMod.default)),
        defaultPath: `${title}.md`,
      });
      if (!path) return;
      const md = htmlToMarkdown(state.editor.getHTML());
      const activeTab = state.tabs.find((t) => t.id === state.activeTabId);
      await registerTrustedScope(getFolderPath(path));
      await writeDocumentFile(path, composeMarkdownFile(md, activeTab?.frontmatter));
      const name = getFileName(path);
      state.updateActiveTabInPane(state.activePaneIndex, {
        path,
        title: stripExtension(name),
        content: state.editor.getHTML(),
        isUnsaved: false,
      });
      return;
    }

    case "file.close-tab": {
      const { activeTabId, safeCloseTab } = useAppStore.getState();
      if (activeTabId) await safeCloseTab(activeTabId);
      return;
    }

    case "file.export":
      store.setCommandPaletteInitialQuery("export");
      store.setCommandPaletteVisible(true);
      return;

    case "file.compile":
      if (store.activeProjectDir) {
        store.setCompileDialogOpen(true);
      }
      return;

    // ── Edit ────────────────────────────────────────────────
    case "edit.find":
      store.requestFind(false);
      return;
    case "edit.replace":
      store.requestFind(true);
      return;
    case "edit.gotoLine":
      store.requestGoToLine();
      return;
    case "edit.undo": {
      const editor = store.editor;
      if (!editor) return;
      editor.chain().focus().undo().run();
      return;
    }
    case "edit.redo": {
      const editor = store.editor;
      if (!editor) return;
      editor.chain().focus().redo().run();
      return;
    }
    case "edit.duplicateSelection": {
      const editor = store.editor;
      if (!editor) return;
      const { from, to } = editor.state.selection;
      const text = editor.state.doc.textBetween(from, to, "\n");
      if (text) editor.chain().focus().insertContentAt(to, text).run();
      return;
    }
    case "edit.pastePlainText": {
      const editor = store.editor;
      if (!editor) return;
      const text = await readClipboardText();
      if (!text) return;
      editor.chain().focus().insertContent(text).run();
      return;
    }

    // ── View ────────────────────────────────────────────────
    case "view.commandPalette":
      store.setCommandPaletteInitialQuery("");
      store.setCommandPaletteVisible(true);
      return;
    case "view.toggleSidebar":
      store.toggleSidebar();
      return;
    case "view.toggleSplit":
      store.toggleSplit();
      return;
    case "view.splitOrientation":
      store.toggleSplitOrientation();
      return;
    case "view.typewriter":
      store.toggleTypewriterMode();
      return;
    case "view.focus":
      store.toggleFocusMode();
      return;
    case "view.distractionFree":
      store.toggleDistractionFree();
      return;
    case "view.dialogueFocus":
      store.toggleDialogueFocus();
      return;
    case "view.cardMode":
      store.toggleCardMode(store.editor);
      return;

    case "view.zoomIn": {
      const now = Date.now();
      if (now - _lastZoomMs < 200) return;
      _lastZoomMs = now;
      const current = useAppStore.getState().settings.editorZoom;
      useAppStore.getState().setEditorZoom(current + 0.1);
      return;
    }
    case "view.zoomOut": {
      const now = Date.now();
      if (now - _lastZoomMs < 200) return;
      _lastZoomMs = now;
      const current = useAppStore.getState().settings.editorZoom;
      useAppStore.getState().setEditorZoom(current - 0.1);
      return;
    }
    case "view.zoomReset":
      store.resetEditorZoom();
      return;

    // ── Format ──────────────────────────────────────────────
    case "format.bold":
    case "format.italic":
    case "format.underline":
    case "format.strikethrough":
    case "format.code":
    case "format.highlight":
    case "format.paragraph":
    case "format.h1":
    case "format.h2":
    case "format.h3":
    case "format.bulletList":
    case "format.orderedList":
    case "format.blockquote":
    case "format.codeBlock":
    case "format.alignLeft":
    case "format.alignCenter":
    case "format.alignRight":
    case "format.alignJustify": {
      const editor = store.editor;
      if (!editor) return;
      switch (id) {
        case "format.bold":
          editor.chain().focus().toggleBold().run();
          return;
        case "format.italic":
          editor.chain().focus().toggleItalic().run();
          return;
        case "format.underline":
          editor.chain().focus().toggleUnderline().run();
          return;
        case "format.strikethrough":
          editor.chain().focus().toggleStrike().run();
          return;
        case "format.code":
          editor.chain().focus().toggleCode().run();
          return;
        case "format.highlight":
          editor.chain().focus().toggleHighlight().run();
          return;
        case "format.paragraph":
          editor.chain().focus().setParagraph().run();
          return;
        case "format.h1":
          editor.chain().focus().toggleHeading({ level: 1 }).run();
          return;
        case "format.h2":
          editor.chain().focus().toggleHeading({ level: 2 }).run();
          return;
        case "format.h3":
          editor.chain().focus().toggleHeading({ level: 3 }).run();
          return;
        case "format.bulletList":
          editor.chain().focus().toggleBulletList().run();
          return;
        case "format.orderedList":
          editor.chain().focus().toggleOrderedList().run();
          return;
        case "format.blockquote":
          editor.chain().focus().toggleBlockquote().run();
          return;
        case "format.codeBlock":
          editor.chain().focus().toggleCodeBlock().run();
          return;
        case "format.alignLeft":
          editor.chain().focus().setTextAlign("left").run();
          return;
        case "format.alignCenter":
          editor.chain().focus().setTextAlign("center").run();
          return;
        case "format.alignRight":
          editor.chain().focus().setTextAlign("right").run();
          return;
        case "format.alignJustify":
          editor.chain().focus().setTextAlign("justify").run();
          return;
      }
      return;
    }

    // ── Insert ─────────────────────────────────────────────
    case "insert.table": {
      const editor = store.editor;
      if (!editor) return;
      editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run();
      requestAnimationFrame(() => {
        const tables = editor.view.dom.querySelectorAll("div.tableWrapper table, table.lettera-table");
        const last = tables[tables.length - 1] as HTMLTableElement | undefined;
        const firstCell = last?.querySelector("td,th") as HTMLElement | null;
        if (!firstCell) return;
        const r = firstCell.getBoundingClientRect();
        const pos = editor.view.posAtCoords({ left: r.left + 8, top: r.top + r.height / 2 })?.pos;
        if (pos) editor.chain().focus().setTextSelection(pos).run();
      });
      return;
    }
    case "insert.horizontalRule": {
      const editor = store.editor;
      if (!editor) return;
      editor.chain().focus().setHorizontalRule().run();
      return;
    }
    case "insert.callout": {
      const editor = store.editor;
      if (!editor) return;
      editor.chain().focus().toggleCallout({ type: "info" }).run();
      return;
    }
    case "insert.footnote": {
      const editor = store.editor;
      if (!editor) return;
      editor.commands.addFootnote();
      return;
    }
    case "insert.mathInline": {
      const editor = store.editor;
      if (!editor) return;
      editor.commands.setMathInline();
      return;
    }
    case "insert.mathBlock": {
      const editor = store.editor;
      if (!editor) return;
      editor.commands.setMathBlock();
      return;
    }
    case "insert.mermaidDiagram": {
      const editor = store.editor;
      if (!editor) return;
      editor.commands.setMermaidDiagram();
      return;
    }

    // ── Tools ──────────────────────────────────────────────
    case "tools.workspaceSearch":
      store.setSidebarOpen(true);
      store.setSidebarActiveTab("search");
      return;
    case "tools.statistics":
      store.setSidebarOpen(true);
      store.setSidebarActiveTab("stats");
      return;
    case "tools.snippets":
      await openSettingsWindow("snippets");
      return;
    case "tools.showWelcome":
      store.setWelcomeSeen(false);
      return;
    case "tools.copyCrashReport": {
      const report = await buildCrashReport();
      const text = formatCrashReportForClipboard(report);
      await writeClipboardText(text);
      return;
    }

    default:
      console.warn(`[menu-bridge] unhandled menu command: ${id}`);
  }
}
