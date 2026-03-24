mod commands;

use commands::files;
use commands::settings;
use tauri::Manager;
use tauri::http::Response;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_shell::init())
        .register_uri_scheme_protocol("localfile", |_app, request| {
            let uri = request.uri().to_string();

            // Strip platform-specific prefix:
            // macOS/Linux: "localfile://localhost/..."
            // Windows:     "http://localfile.localhost/..."
            let encoded_path = if let Some(p) = uri.strip_prefix("localfile://localhost/") {
                p
            } else if let Some(p) = uri.strip_prefix("http://localfile.localhost/") {
                p
            } else {
                return Response::builder()
                    .status(400)
                    .body(b"Invalid URL format".to_vec())
                    .unwrap();
            };

            // Decode percent-encoded path (e.g. %20 → space)
            let decoded = percent_encoding::percent_decode_str(encoded_path)
                .decode_utf8_lossy()
                .to_string();

            // Ensure path is absolute (starts with / on Unix or drive letter on Windows)
            let file_path = if decoded.starts_with('/') || decoded.chars().nth(1) == Some(':') {
                decoded
            } else {
                format!("/{decoded}")
            };

            match std::fs::read(&file_path) {
                Ok(data) => {
                    // Guess MIME type from extension
                    let mime = match file_path.rsplit('.').next().unwrap_or("").to_lowercase().as_str() {
                        "png" => "image/png",
                        "jpg" | "jpeg" => "image/jpeg",
                        "gif" => "image/gif",
                        "svg" => "image/svg+xml",
                        "webp" => "image/webp",
                        "bmp" => "image/bmp",
                        "ico" => "image/x-icon",
                        "avif" => "image/avif",
                        _ => "application/octet-stream",
                    };

                    Response::builder()
                        .status(200)
                        .header("Content-Type", mime)
                        .header("Access-Control-Allow-Origin", "*")
                        .body(data)
                        .unwrap()
                }
                Err(_) => {
                    Response::builder()
                        .status(404)
                        .body(b"File not found".to_vec())
                        .unwrap()
                }
            }
        })
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            // Apply native window effects
            let window = app
                .handle()
                .get_webview_window("main")
                .expect("Failed to get main window");

            #[cfg(target_os = "windows")]
            {
                use window_vibrancy::apply_mica;
                let _ = apply_mica(&window, None);
            }

            #[cfg(target_os = "macos")]
            {
                use window_vibrancy::{apply_vibrancy, NSVisualEffectMaterial};
                let _ = apply_vibrancy(
                    &window,
                    NSVisualEffectMaterial::Sidebar,
                    None,
                    None,
                );
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            files::read_directory,
            files::open_folder_dialog,
            files::open_file_dialog,
            files::get_platform,
            files::read_file,
            files::write_file,
            files::create_file,
            files::read_image_base64,
            files::write_binary_file,
            files::create_directory,
            files::rename_path,
            files::delete_path,
            files::atomic_write_file,
            files::file_exists,
            files::get_file_size,
            settings::load_settings,
            settings::save_settings,
            settings::get_config_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
