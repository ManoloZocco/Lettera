use font_kit::source::SystemSource;

/// Returns font family names installed on the system (via font-kit `all_families`).
#[tauri::command]
pub fn list_system_font_families() -> Result<Vec<String>, String> {
    let source = SystemSource::new();
    let mut families = source.all_families().map_err(|e| e.to_string())?;
    families.sort();
    Ok(families)
}
