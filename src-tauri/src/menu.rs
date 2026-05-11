//! Native menu bar for Lettera.
//!
//! Builds a Tauri v2 native menu (File / Edit / View / Window / Help) and
//! forwards custom menu items to the frontend via the `menu://command` event.
//!
//! Predefined items (Cut/Copy/Paste/Undo/Redo/Quit/Minimize/Maximize/…) are
//! wired directly to the OS and are NOT forwarded to the frontend.
//!
//! Menu labels are intentionally hard-coded in English: Tauri v2 menu labels
//! are static Rust strings, and runtime re-translation when the i18n language
//! changes would require tearing down and rebuilding the entire menu. The
//! `menu.*` i18n keys in `src/locales/{en,it}.json` are provided so an
//! in-app visual mirror of the menu can be localized if ever needed.

use serde::Serialize;
use tauri::{
    menu::{Menu, MenuBuilder, MenuEvent, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder},
    AppHandle, Emitter, Runtime,
};

#[derive(Clone, Serialize)]
pub struct MenuCommandPayload {
    pub id: String,
}

/// Builds the native menu bar.
pub fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    // ── File ────────────────────────────────────────────────────────────
    // `mut` is only consumed on non-mac; silence the warning when building on mac.
    #[cfg_attr(target_os = "macos", allow(unused_mut))]
    let mut file = SubmenuBuilder::new(app, "File")
        .item(
            &MenuItemBuilder::with_id("file.new", "New")
                .accelerator("CmdOrCtrl+N")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("file.open", "Open…")
                .accelerator("CmdOrCtrl+O")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("file.open-folder", "Open Folder…")
                .accelerator("CmdOrCtrl+Shift+O")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("file.save", "Save")
                .accelerator("CmdOrCtrl+S")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("file.save-as", "Save As…")
                .accelerator("CmdOrCtrl+Shift+S")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("file.close-tab", "Close Tab")
                .accelerator("CmdOrCtrl+W")
                .build(app)?,
        )
        .separator()
        .item(&MenuItemBuilder::with_id("file.import", "Import…").build(app)?)
        .item(&MenuItemBuilder::with_id("file.export", "Export…").build(app)?);

    // On macOS, Quit lives in the application menu and should not appear in File.
    #[cfg(not(target_os = "macos"))]
    {
        file = file
            .separator()
            .item(&PredefinedMenuItem::quit(app, Some("Quit"))?);
    }

    let file = file.build()?;

    // ── Edit ────────────────────────────────────────────────────────────
    let edit = SubmenuBuilder::new(app, "Edit")
        .item(&PredefinedMenuItem::undo(app, Some("Undo"))?)
        .item(&PredefinedMenuItem::redo(app, Some("Redo"))?)
        .separator()
        .item(&PredefinedMenuItem::cut(app, Some("Cut"))?)
        .item(&PredefinedMenuItem::copy(app, Some("Copy"))?)
        .item(&PredefinedMenuItem::paste(app, Some("Paste"))?)
        .item(&PredefinedMenuItem::select_all(app, Some("Select All"))?)
        .separator()
        .item(
            &MenuItemBuilder::with_id("edit.find", "Find")
                .accelerator("CmdOrCtrl+F")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("edit.replace", "Replace")
                .accelerator("CmdOrCtrl+H")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("edit.goto-line", "Go to Line…")
                .accelerator("CmdOrCtrl+G")
                .build(app)?,
        )
        .build()?;

    // ── View ────────────────────────────────────────────────────────────
    // Zoom accelerators use `CmdOrCtrl+=` (not `CmdOrCtrl+Plus`): on US/EU
    // layouts the physical `=` key emits `+` only with Shift. Tauri v2
    // resolves accelerators against physical keys, so `CmdOrCtrl+=` matches
    // both Cmd+= and Cmd+Shift+= without requiring Shift.
    // NOTE: on Italian keyboards '+' lives on a *different* physical key, so
    // `CmdOrCtrl+=` misses it. A JS keydown handler in App.tsx covers that
    // case by checking event.key === "+" with !shiftKey.
    let view = SubmenuBuilder::new(app, "View")
        .item(
            &MenuItemBuilder::with_id("view.toggle-sidebar", "Toggle Sidebar")
                .accelerator("CmdOrCtrl+B")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("view.toggle-split", "Toggle Split")
                .accelerator("CmdOrCtrl+\\")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::with_id("view.typewriter", "Typewriter Mode")
                .accelerator("CmdOrCtrl+Alt+T")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("view.focus", "Focus Mode")
                .accelerator("CmdOrCtrl+Alt+F")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("view.distraction-free", "Distraction Free")
                .accelerator("CmdOrCtrl+Alt+Enter")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("view.dialogue-focus", "Dialogue Focus")
                .accelerator("CmdOrCtrl+Alt+D")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::with_id("view.zoom-in", "Zoom In")
                .accelerator("CmdOrCtrl+=")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("view.zoom-out", "Zoom Out")
                .accelerator("CmdOrCtrl+-")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("view.zoom-reset", "Reset Zoom")
                .accelerator("CmdOrCtrl+0")
                .build(app)?,
        )
        .build()?;

    // ── Window ──────────────────────────────────────────────────────────
    let window = SubmenuBuilder::new(app, "Window")
        .item(&PredefinedMenuItem::minimize(app, Some("Minimize"))?)
        .item(&PredefinedMenuItem::maximize(app, Some("Maximize"))?)
        .separator()
        .item(
            &MenuItemBuilder::with_id("window.settings", "Settings…")
                .accelerator("CmdOrCtrl+,")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::with_id("window.shortcuts", "Shortcuts…")
                .accelerator("CmdOrCtrl+/")
                .build(app)?,
        )
        .build()?;

    // ── Help ────────────────────────────────────────────────────────────
    let help = SubmenuBuilder::new(app, "Help")
        .item(&MenuItemBuilder::with_id("help.whats-new", "What's New…").build(app)?)
        .item(&MenuItemBuilder::with_id("help.shortcuts", "Keyboard Shortcuts").build(app)?)
        .separator()
        .item(&MenuItemBuilder::with_id("help.about", "About Lettera").build(app)?)
        .build()?;

    // ── Assemble ────────────────────────────────────────────────────────
    #[cfg(target_os = "macos")]
    {
        let app_menu = SubmenuBuilder::new(app, "Lettera")
            .item(&PredefinedMenuItem::about(
                app,
                Some("About Lettera"),
                None,
            )?)
            .separator()
            .item(&PredefinedMenuItem::services(app, None)?)
            .separator()
            .item(&PredefinedMenuItem::hide(app, None)?)
            .item(&PredefinedMenuItem::hide_others(app, None)?)
            .item(&PredefinedMenuItem::show_all(app, None)?)
            .separator()
            .item(&PredefinedMenuItem::quit(app, None)?)
            .build()?;

        return MenuBuilder::new(app)
            .item(&app_menu)
            .item(&file)
            .item(&edit)
            .item(&view)
            .item(&window)
            .item(&help)
            .build();
    }

    #[cfg(not(target_os = "macos"))]
    {
        MenuBuilder::new(app)
            .item(&file)
            .item(&edit)
            .item(&view)
            .item(&window)
            .item(&help)
            .build()
    }
}

/// Forwards custom menu items to the frontend as `menu://command` events.
///
/// Predefined items (undo/redo/cut/copy/paste/quit/…) generate menu events
/// with opaque numeric ids that do not contain a dot — we filter those out
/// so the OS can continue to handle them natively.
pub fn on_menu_event<R: Runtime>(app: &AppHandle<R>, event: MenuEvent) {
    let id = event.id().as_ref();
    if !id.contains('.') {
        return;
    }
    if let Err(err) = app.emit(
        "menu://command",
        MenuCommandPayload {
            id: id.to_string(),
        },
    ) {
        log::warn!("Failed to emit menu://command for {id}: {err}");
    }
}
