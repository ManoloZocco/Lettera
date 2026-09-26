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
    #[serde(default = "default_editor_zoom")]
    pub editor_zoom: f32,
    #[serde(default = "default_spellcheck")]
    pub spellcheck: bool,

    #[serde(default = "default_font_family")]
    pub font_family: String,
    #[serde(default = "default_line_height")]
    pub line_height: String,
    #[serde(default = "default_editor_width")]
    pub editor_width: String,
    #[serde(default = "default_paragraph_indent")]
    pub paragraph_indent: String,
    #[serde(default = "default_accent_color")]
    pub accent_color: String,
    #[serde(default = "default_smart_typography")]
    pub smart_typography: bool,
    #[serde(default = "default_auto_close_brackets")]
    pub auto_close_brackets: bool,
    #[serde(default = "default_daily_word_goal")]
    pub daily_word_goal: u32,
    #[serde(default = "default_auto_save_interval")]
    pub auto_save_interval: u32,
    #[serde(default = "default_restore_session")]
    pub restore_session: bool,
    #[serde(default = "default_backup_folder")]
    pub backup_folder: String,
    #[serde(default = "default_backup_interval")]
    pub backup_interval: u32,
    #[serde(default = "default_sync_folder")]
    pub sync_folder: String,
    /// The vault folder, empty when there is none.
    ///
    /// This file is the machine-local one, and it has to carry the vault path
    /// even when the rest of the configuration lives inside the vault: without
    /// it, finding the settings would mean already knowing where they are.
    #[serde(default = "default_vault_folder")]
    pub vault_folder: String,
    /// Where the configuration lives: "app" or "vault". Machine-local.
    #[serde(default = "default_config_location")]
    pub config_location: String,
    #[serde(default = "default_language")]
    pub language: String,

    #[serde(default = "default_update_channel")]
    pub update_channel: String,

    #[serde(default = "default_last_seen_version")]
    pub last_seen_version: Option<String>,

    /// `true` once the user has finished or skipped the Welcome window.
    ///
    /// Deliberately has no legacy migration: settings files written before
    /// the Welcome window existed simply lack the key, so it defaults to
    /// `false` and the window opens once on the first launch after the
    /// upgrade — for new and existing installs alike. Its predecessor
    /// `onboardingSeen` (the old tour) is left behind on purpose; serde
    /// ignores it on read and drops it on the next save.
    #[serde(default = "default_welcome_seen")]
    pub welcome_seen: bool,

    // Export defaults
    #[serde(default = "default_export_pdf_margins")]
    pub export_pdf_margins: String,
    #[serde(default = "default_export_pdf_font_size_pt")]
    pub export_pdf_font_size_pt: u32,
    #[serde(default = "default_export_pdf_line_spacing")]
    pub export_pdf_line_spacing: String,
    #[serde(default = "default_export_docx_style")]
    pub export_docx_style: String,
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
fn default_editor_zoom() -> f32 { 1.0 }
fn default_spellcheck() -> bool { true }
fn default_font_family() -> String { "Literata".to_string() }
fn default_line_height() -> String { "normal".to_string() }
fn default_editor_width() -> String { "normal".to_string() }
fn default_paragraph_indent() -> String { "none".to_string() }
fn default_accent_color() -> String { "blue".to_string() }
fn default_smart_typography() -> bool { true }
fn default_auto_close_brackets() -> bool { false }
fn default_daily_word_goal() -> u32 { 0 }
fn default_auto_save_interval() -> u32 { 2000 }
fn default_restore_session() -> bool { true }
fn default_backup_folder() -> String { "".to_string() }
fn default_backup_interval() -> u32 { 300000 }
fn default_sync_folder() -> String { "".to_string() }
fn default_vault_folder() -> String { "".to_string() }
fn default_config_location() -> String { "app".to_string() }
fn default_language() -> String { "it".to_string() }
fn default_update_channel() -> String { "stable".to_string() }
fn default_last_seen_version() -> Option<String> { None }
fn default_welcome_seen() -> bool { false }

fn default_export_pdf_margins() -> String { "normal".to_string() }
fn default_export_pdf_font_size_pt() -> u32 { 11 }
fn default_export_pdf_line_spacing() -> String { "onePointFive".to_string() }
fn default_export_docx_style() -> String { "classic".to_string() }

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme_mode: "auto".to_string(),
            skip_start_screen: false,
            recent_files: Vec::new(),
            font_size: default_font_size(),
            editor_zoom: default_editor_zoom(),
            spellcheck: default_spellcheck(),

            font_family: default_font_family(),
            line_height: default_line_height(),
            editor_width: default_editor_width(),
            paragraph_indent: default_paragraph_indent(),
            accent_color: default_accent_color(),
            smart_typography: default_smart_typography(),
            auto_close_brackets: default_auto_close_brackets(),
            daily_word_goal: default_daily_word_goal(),
            auto_save_interval: default_auto_save_interval(),
            restore_session: default_restore_session(),
            backup_folder: default_backup_folder(),
            backup_interval: default_backup_interval(),
            sync_folder: default_sync_folder(),
            vault_folder: default_vault_folder(),
            config_location: default_config_location(),
            language: default_language(),
            update_channel: default_update_channel(),
            last_seen_version: default_last_seen_version(),
            welcome_seen: default_welcome_seen(),

            export_pdf_margins: default_export_pdf_margins(),
            export_pdf_font_size_pt: default_export_pdf_font_size_pt(),
            export_pdf_line_spacing: default_export_pdf_line_spacing(),
            export_docx_style: default_export_docx_style(),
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

    let raw: serde_json::Value = match serde_json::from_str(&content) {
        Ok(value) => value,
        Err(e) => {
            // If corrupt, return defaults.
            log::warn!("Settings file corrupt, using defaults: {}", e);
            let defaults = AppSettings::default();
            let json = serde_json::to_string_pretty(&defaults).unwrap_or_default();
            let _ = fs::write(&path, json);
            return Ok(defaults);
        }
    };

    let settings: AppSettings = match serde_json::from_value(raw) {
        Ok(settings) => settings,
        Err(e) => {
            log::warn!("Settings file has incompatible fields, using defaults: {}", e);
            let defaults = AppSettings::default();
            let json = serde_json::to_string_pretty(&defaults).unwrap_or_default();
            let _ = fs::write(&path, json);
            return Ok(defaults);
        }
    };

    Ok(settings)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deserializes_legacy_settings_without_welcome_fields() {
        let json = r#"{
            "themeMode": "auto",
            "skipStartScreen": false,
            "recentFiles": []
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.editor_zoom, 1.0);
        assert_eq!(settings.last_seen_version, None);
        assert!(!settings.welcome_seen);
    }

    #[test]
    fn upgrading_from_the_old_tour_still_opens_the_welcome_window_once() {
        // A settings file from a version that shipped the onboarding tour:
        // the user dismissed it, so `onboardingSeen` is true. That says
        // nothing about the Welcome window, which must still open once.
        let json = r#"{
            "themeMode": "dark",
            "skipStartScreen": false,
            "recentFiles": [],
            "onboardingSeen": true
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert!(!settings.welcome_seen);
        // Settings the user had already chosen survive the upgrade untouched.
        assert_eq!(settings.theme_mode, "dark");
    }

    #[test]
    fn keeps_the_welcome_window_closed_once_it_has_been_seen() {
        let json = r#"{
            "themeMode": "auto",
            "skipStartScreen": false,
            "recentFiles": [],
            "welcomeSeen": true
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert!(settings.welcome_seen);
    }

    /// The bootstrap file is where the vault path has to survive, or a vault
    /// holding the configuration could never be found again.
    #[test]
    fn keeps_the_vault_path_and_the_config_location() {
        let json = r#"{
            "themeMode": "auto",
            "skipStartScreen": false,
            "recentFiles": [],
            "vaultFolder": "/home/m/Scrittura",
            "configLocation": "vault"
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.vault_folder, "/home/m/Scrittura");
        assert_eq!(settings.config_location, "vault");

        let written = serde_json::to_string(&settings).unwrap();
        assert!(written.contains("\"vaultFolder\":\"/home/m/Scrittura\""));
        assert!(written.contains("\"configLocation\":\"vault\""));
    }

    #[test]
    fn defaults_to_no_vault_and_app_config() {
        let json = r#"{
            "themeMode": "auto",
            "skipStartScreen": false,
            "recentFiles": []
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.vault_folder, "");
        assert_eq!(settings.config_location, "app");
    }

    #[test]
    fn deserializes_settings_with_update_channel() {
        let json = r#"{
            "themeMode": "auto",
            "skipStartScreen": false,
            "recentFiles": [],
            "updateChannel": "dev"
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.update_channel, "dev");
    }

    #[test]
    fn deserializes_settings_default_update_channel() {
        let json = r#"{
            "themeMode": "auto",
            "skipStartScreen": false,
            "recentFiles": []
        }"#;

        let settings: AppSettings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.update_channel, "stable");
    }

    #[test]
    fn serializes_welcome_fields() {
        let settings = AppSettings {
            welcome_seen: true,
            last_seen_version: Some("1.2.3".to_string()),
            ..AppSettings::default()
        };

        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains("\"welcomeSeen\":true"));
        assert!(json.contains("\"lastSeenVersion\":\"1.2.3\""));
        // The retired key is not written back out.
        assert!(!json.contains("onboardingSeen"));
    }

    #[test]
    fn serializes_editor_zoom_field() {
        let settings = AppSettings {
            editor_zoom: 1.2,
            ..AppSettings::default()
        };

        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains("\"editorZoom\":1.2"));
    }
}
