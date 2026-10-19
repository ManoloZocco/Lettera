use std::fs;
use std::path::PathBuf;

/// Returns the log directory used by tauri-plugin-log.
fn log_dir() -> Option<PathBuf> {
    // tauri-plugin-log writes to: {config_dir}/{bundle_identifier}/logs/
    // On macOS: ~/Library/Logs/com.lettera.editor/
    // On Windows: %APPDATA%/com.lettera.editor/logs/
    // On Linux: ~/.config/com.lettera.editor/logs/

    #[cfg(target_os = "macos")]
    {
        dirs::home_dir().map(|h| h.join("Library/Logs/com.lettera.editor"))
    }

    #[cfg(target_os = "windows")]
    {
        dirs::config_dir().map(|c| c.join("com.lettera.editor/logs"))
    }

    #[cfg(target_os = "linux")]
    {
        dirs::config_dir().map(|c| c.join("com.lettera.editor/logs"))
    }
}

/// Read the last N lines from the most recent log file.
#[tauri::command]
pub fn read_crash_logs(max_lines: Option<usize>) -> Result<String, String> {
    let dir = log_dir().ok_or("Could not determine log directory")?;
    if !dir.exists() {
        return Ok(String::new());
    }

    // Find all log files, sorted by modification time (newest first)
    let mut log_files: Vec<_> = fs::read_dir(&dir)
        .map_err(|e| format!("Failed to read log dir: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| {
            e.path()
                .extension()
                .map(|ext| ext == "log")
                .unwrap_or(false)
        })
        .collect();

    log_files.sort_by(|a, b| {
        let ta = a.metadata().and_then(|m| m.modified()).ok();
        let tb = b.metadata().and_then(|m| m.modified()).ok();
        tb.cmp(&ta) // newest first
    });

    let limit = max_lines.unwrap_or(200);
    let mut collected_lines: Vec<String> = Vec::new();

    for entry in log_files.iter() {
        if collected_lines.len() >= limit {
            break;
        }

        let content = fs::read_to_string(entry.path()).unwrap_or_default();
        let lines: Vec<&str> = content.lines().collect();

        // Take from the end of each file (most recent entries)
        let remaining = limit - collected_lines.len();
        let start = lines.len().saturating_sub(remaining);
        for line in &lines[start..] {
            collected_lines.push((*line).to_string());
        }
    }

    Ok(collected_lines.join("\n"))
}

/// Returns system info for crash reports.
#[tauri::command]
pub fn get_system_info() -> Result<String, String> {
    let os = std::env::consts::OS;
    let arch = std::env::consts::ARCH;
    let version = env!("CARGO_PKG_VERSION");

    let info = format!(
        "app_version: {}\nos: {}\narch: {}\nrust_version: {}",
        version,
        os,
        arch,
        rustc_version(),
    );

    Ok(info)
}

fn rustc_version() -> &'static str {
    env!("CARGO_PKG_RUST_VERSION")
}
