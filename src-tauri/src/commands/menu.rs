use serde::Deserialize;
use tauri::{AppHandle, Runtime};

#[derive(Debug, Deserialize)]
pub struct MenuEnabledUpdate {
    pub id: String,
    pub enabled: bool,
}

#[tauri::command]
pub fn update_menu_enabled<R: Runtime>(
    app: AppHandle<R>,
    updates: Vec<MenuEnabledUpdate>,
) -> Result<(), String> {
    crate::menu::apply_enabled_updates(&app, &updates).map_err(|e| e.to_string())
}
