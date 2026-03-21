use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub theme_mode: String,
    pub skip_start_screen: bool,
    pub recent_files: Vec<RecentFile>,
    #[serde(default = "default_font_size")]
    pub font_size: u32,
    #[serde(default = "default_spellcheck")]
    pub spellcheck: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RecentFile {
    pub name: String,
    pub path: String,
    pub folder_path: String,
    pub last_opened: String,
}

fn default_font_size() -> u32 { 18 }
fn default_spellcheck() -> bool { true }

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme_mode: "auto".to_string(),
            skip_start_screen: false,
            recent_files: Vec::new(),
            font_size: default_font_size(),
            spellcheck: default_spellcheck(),
        }
    }
}

/// Returns the app config directory, creating it if needed.
fn app_config_dir() -> PathBuf {
    let config_dir = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    let app_dir = config_dir.join("lettera");
    if !app_dir.exists() {
        let _ = fs::create_dir_all(&app_dir);
    }
    app_dir
}

fn settings_path() -> PathBuf {
    app_config_dir().join("lettera-settings.json")
}

#[tauri::command]
pub fn load_settings() -> Result<AppSettings, String> {
    let path = settings_path();
    if !path.exists() {
        let defaults = AppSettings::default();
        // Create the file with defaults
        let json = serde_json::to_string_pretty(&defaults)
            .map_err(|e| format!("Failed to serialize defaults: {}", e))?;
        let _ = fs::write(&path, json);
        return Ok(defaults);
    }

    let content = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read settings: {}", e))?;

    serde_json::from_str(&content).map_err(|e| {
        // If corrupt, return defaults
        log::warn!("Settings file corrupt, using defaults: {}", e);
        let defaults = AppSettings::default();
        let json = serde_json::to_string_pretty(&defaults).unwrap_or_default();
        let _ = fs::write(&path, json);
        format!("Reset corrupt settings: {}", e)
    }).or_else(|_| Ok(AppSettings::default()))
}

#[tauri::command]
pub fn save_settings(settings: AppSettings) -> Result<(), String> {
    let path = settings_path();
    let json = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    fs::write(&path, json)
        .map_err(|e| format!("Failed to write settings: {}", e))
}

#[tauri::command]
pub fn get_config_dir() -> Result<String, String> {
    app_config_dir().to_str()
        .map(|s| s.to_string())
        .ok_or_else(|| "Config dir path is not valid UTF-8".to_string())
}
