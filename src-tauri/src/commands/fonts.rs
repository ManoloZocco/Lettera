use font_kit::source::SystemSource;

/// Returns font family names installed on the system (via font-kit `all_families`).
/// Offloaded to a blocking thread so the async IPC runtime stays responsive.
#[tauri::command]
pub async fn list_system_font_families() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let source = SystemSource::new();
        let mut families = source.all_families().map_err(|e| e.to_string())?;
        families.sort();
        Ok(families)
    })
    .await
    .map_err(|e| e.to_string())?
}
