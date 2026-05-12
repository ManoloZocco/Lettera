#[tauri::command]
pub fn read_clipboard_text() -> Result<String, String> {
    let mut clipboard = arboard::Clipboard::new()
        .map_err(|err| format!("Failed to access clipboard: {err}"))?;

    clipboard
        .get_text()
        .map_err(|err| format!("Failed to read clipboard text: {err}"))
}

#[tauri::command]
pub fn write_clipboard_text(text: String) -> Result<(), String> {
    let mut clipboard = arboard::Clipboard::new()
        .map_err(|err| format!("Failed to access clipboard: {err}"))?;

    clipboard
        .set_text(text)
        .map_err(|err| format!("Failed to write clipboard text: {err}"))
}
