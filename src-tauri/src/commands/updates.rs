use std::time::Duration;

use tauri::{Runtime, Webview};
use tauri_plugin_updater::UpdaterExt;
use url::Url;

#[tauri::command]
pub async fn check_and_install_update_from_endpoint<R: Runtime>(
    webview: Webview<R>,
    endpoint: String,
    headers: Option<Vec<(String, String)>>,
) -> Result<Option<String>, String> {
    let endpoint = Url::parse(&endpoint).map_err(|e| format!("Invalid endpoint URL: {e}"))?;

    let mut builder = webview.updater_builder();

    if let Some(headers) = headers {
        for (key, value) in headers {
            builder = builder
                .header(key, value)
                .map_err(|e| format!("Invalid updater header: {e}"))?;
        }
    }

    builder = builder
        .endpoints(vec![endpoint])
        .map_err(|e| format!("Invalid updater endpoints: {e}"))?;

    // Keep parity with JS-side plugin defaults to avoid hanging calls.
    builder = builder.timeout(Duration::from_secs(30));

    let updater = builder
        .build()
        .map_err(|e| format!("Failed to build updater: {e}"))?;

    let Some(update) = updater
        .check()
        .await
        .map_err(|e| format!("Update check failed: {e}"))?
    else {
        return Ok(None);
    };

    let version = update.version.clone();

    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|e| format!("Update install failed: {e}"))?;

    Ok(Some(version))
}
