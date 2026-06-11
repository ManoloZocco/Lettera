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

#[derive(serde::Deserialize, Debug)]
struct GithubRelease {
    tag_name: String,
    prerelease: bool,
    draft: bool,
}

fn is_tag_for_channel(tag: &str, channel: &str) -> bool {
    if channel == "dev" {
        tag.contains("-dev") || tag.contains("-test")
    } else if channel == "beta" {
        tag.contains("-beta")
    } else {
        let marker = format!("-{}", channel);
        tag.contains(&marker)
    }
}

pub async fn resolve_channel_endpoint(channel: &str) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("lettera-updater")
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let url = "https://api.github.com/repos/ManoloZocco/lettera-releases/releases?per_page=50";
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("GitHub API request failed: {e}"))?;

    if !response.status().is_success() {
        return Err(format!("GitHub API returned error status: {}", response.status()));
    }

    let releases: Vec<serde_json::Value> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse GitHub releases: {e}"))?;

    if channel == "stable" {
        // Find the latest stable release (prerelease: false, draft: false)
        let matched = releases
            .into_iter()
            .find(|r| {
                let draft = r["draft"].as_bool().unwrap_or(false);
                let prerelease = r["prerelease"].as_bool().unwrap_or(false);
                !draft && !prerelease
            });

        match matched {
            Some(r) => {
                // Look for an asset that ends with .json
                if let Some(assets) = r["assets"].as_array() {
                    for asset in assets {
                        if let Some(name) = asset["name"].as_str() {
                            if name.ends_with(".json") {
                                if let Some(download_url) = asset["browser_download_url"].as_str() {
                                    return Ok(download_url.to_string());
                                }
                            }
                        }
                    }
                }
                // Fallback to standard URL
                let tag = r["tag_name"].as_str().unwrap_or("v0.1.0");
                Ok(format!("https://github.com/ManoloZocco/lettera-releases/releases/download/{}/latest.json", tag))
            }
            None => Err("No published stable release found".to_string()),
        }
    } else {
        // dev or beta
        let matched = releases
            .into_iter()
            .find(|r| {
                let draft = r["draft"].as_bool().unwrap_or(false);
                let prerelease = r["prerelease"].as_bool().unwrap_or(false);
                let tag = r["tag_name"].as_str().unwrap_or("");
                !draft && prerelease && is_tag_for_channel(tag, channel)
            });

        match matched {
            Some(r) => {
                // Look for an asset that ends with .json
                if let Some(assets) = r["assets"].as_array() {
                    for asset in assets {
                        if let Some(name) = asset["name"].as_str() {
                            if name.ends_with(".json") {
                                if let Some(download_url) = asset["browser_download_url"].as_str() {
                                    return Ok(download_url.to_string());
                                }
                            }
                        }
                    }
                }
                let tag = r["tag_name"].as_str().unwrap_or("");
                Ok(format!("https://github.com/ManoloZocco/lettera-releases/releases/download/{}/latest.json", tag))
            }
            None => Err(format!("No published {channel} release found")),
        }
    }
}

#[tauri::command]
pub async fn check_and_install_channel_update<R: Runtime>(
    webview: Webview<R>,
    channel: String,
) -> Result<Option<String>, String> {
    let endpoint = resolve_channel_endpoint(&channel).await?;
    check_and_install_update_from_endpoint(webview, endpoint, None).await
}

/// Only checks if an update is available; returns the version string if so, without installing.
#[tauri::command]
pub async fn check_channel_update_available<R: Runtime>(
    webview: Webview<R>,
    channel: String,
) -> Result<Option<String>, String> {
    let endpoint = resolve_channel_endpoint(&channel).await?;
    let parsed_url = Url::parse(&endpoint).map_err(|e| format!("Invalid endpoint URL: {e}"))?;

    let updater = webview
        .updater_builder()
        .endpoints(vec![parsed_url])
        .map_err(|e| format!("Invalid updater endpoints: {e}"))?
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| format!("Failed to build updater: {e}"))?;

    let update = updater
        .check()
        .await
        .map_err(|e| format!("Update check failed: {e}"))?;

    Ok(update.map(|u| u.version))
}

pub async fn run_cli_update(
    app_handle: &tauri::AppHandle,
    cli_channel: Option<String>,
) -> Result<(), String> {
    // 1. Determine channel
    let settings = super::settings::load_settings().unwrap_or_default();
    let channel = cli_channel.unwrap_or(settings.update_channel);
    println!("Checking for updates on channel: {}", channel);

    // 2. Resolve endpoint
    let endpoint = resolve_channel_endpoint(&channel).await?;

    println!("Resolved updater endpoint: {}", endpoint);
    let parsed_url = Url::parse(&endpoint).map_err(|e| format!("Invalid endpoint URL: {e}"))?;

    // 3. Build Tauri updater
    let mut builder = app_handle.updater_builder();
    builder = builder
        .endpoints(vec![parsed_url])
        .map_err(|e| format!("Invalid updater endpoints: {e}"))?;
    builder = builder.timeout(Duration::from_secs(30));

    let updater = builder
        .build()
        .map_err(|e| format!("Failed to build updater: {e}"))?;

    println!("Checking for updates...");
    let update = updater
        .check()
        .await
        .map_err(|e| format!("Update check failed: {e}"))?;

    let Some(update) = update else {
        println!("You are on the latest version.");
        return Ok(());
    };

    println!("New version {} is available!", update.version);
    println!("Downloading update bundle...");

    let mut downloaded = 0;
    update
        .download_and_install(
            move |chunk_length, content_length| {
                downloaded += chunk_length;
                if let Some(total) = content_length {
                    let percent = (downloaded as f64 / total as f64 * 100.0) as u32;
                    print!(
                        "\rDownloading: {}% ({:.2} MB / {:.2} MB)",
                        percent,
                        downloaded as f64 / 1_048_576.0,
                        total as f64 / 1_048_576.0
                    );
                } else {
                    print!("\rDownloading: {:.2} MB", downloaded as f64 / 1_048_576.0);
                }
                use std::io::Write;
                let _ = std::io::stdout().flush();
            },
            || {
                println!("\nDownload finished. Installing update...");
            },
        )
        .await
        .map_err(|e| format!("Failed to install update: {e}"))?;

    println!("Update installed successfully. Please restart Lettera.");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_tag_for_channel() {
        assert!(is_tag_for_channel("v0.1.1-dev.1", "dev"));
        assert!(is_tag_for_channel("v0.1.1-test12", "dev"));
        assert!(is_tag_for_channel("v0.1.1-beta.1", "beta"));
        assert!(!is_tag_for_channel("v0.1.1-beta.1", "dev"));
        assert!(!is_tag_for_channel("v0.1.1", "dev"));
    }
}

