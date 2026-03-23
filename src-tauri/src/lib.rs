mod commands;

use commands::files;
use commands::settings;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_shell::init())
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
