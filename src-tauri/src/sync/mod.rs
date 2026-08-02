//! Tauri bindings for the sync layer.
//!
//! All the logic lives in the `sync-core` crate, which knows nothing about
//! Tauri. This module is the thin adapter: it exposes the commands the
//! frontend invokes, and turns [`SyncEvent`]s into window events.

use std::sync::Arc;

use sync_core::network;
use sync_core::{DocumentData, DocumentMeta, SyncEvent, SyncObserver, SyncStatus};
use tauri::{AppHandle, Emitter};

/// Forwards sync events to every window.
///
/// Settings live in their own window, so the window that starts sync is usually
/// not the one showing the titlebar indicator — `emit` broadcasts to all.
struct WindowObserver {
    app: AppHandle,
}

impl SyncObserver for WindowObserver {
    fn on_event(&self, event: SyncEvent) {
        let _ = match event {
            SyncEvent::PeersChanged(count) => self.app.emit("sync://peers-changed", count),
            SyncEvent::StateChanged(status) => self.app.emit("sync://state-changed", status),
            SyncEvent::DocumentUpdated(meta) => self.app.emit("sync://document-updated", meta),
            SyncEvent::DocumentDeleted(id) => self.app.emit("sync://document-deleted", id),
        };
    }
}

fn observer(app: AppHandle) -> Arc<dyn SyncObserver> {
    Arc::new(WindowObserver { app })
}

// ── Document commands ─────────────────────────────────────

/// Create a new CRDT-synced document.
#[tauri::command]
pub fn sync_create_document(title: String, content: String) -> Result<DocumentMeta, String> {
    sync_core::store::create_document(&title, &content)
}

/// Get a document's content by ID.
#[tauri::command]
pub fn sync_get_document(doc_id: String) -> Result<Option<DocumentData>, String> {
    sync_core::store::get_document(&doc_id)
}

/// Update a document's content.
#[tauri::command]
pub fn sync_update_content(doc_id: String, content: String) -> Result<(), String> {
    sync_core::store::update_content(&doc_id, &content)
}

/// Update a document's title.
#[tauri::command]
pub fn sync_update_title(doc_id: String, title: String) -> Result<(), String> {
    sync_core::store::update_title(&doc_id, &title)
}

/// List all synced document metadata.
#[tauri::command]
pub fn sync_list_documents() -> Result<Vec<DocumentMeta>, String> {
    sync_core::store::list_documents()
}

/// Delete a synced document.
#[tauri::command]
pub fn sync_delete_document(doc_id: String) -> Result<(), String> {
    sync_core::store::delete_document(&doc_id)
}

/// Get the sync data directory path.
#[tauri::command]
pub fn sync_get_data_dir() -> Result<String, String> {
    Ok(sync_core::sync_dir()?.to_string_lossy().to_string())
}

// ── Network commands ──────────────────────────────────────

/// Start a new sync space. Returns the ticket to share with other devices.
#[tauri::command]
pub async fn sync_start(app: AppHandle) -> Result<String, String> {
    network::sync_start(observer(app)).await
}

/// Join an existing sync space from a ticket.
#[tauri::command]
pub async fn sync_join(app: AppHandle, space_id: String) -> Result<String, String> {
    network::sync_join(observer(app), space_id).await
}

/// Stop syncing and tear down the network.
#[tauri::command]
pub async fn sync_stop(app: AppHandle) -> Result<(), String> {
    network::sync_stop(observer(app)).await
}

/// Rotate the space key, revoking every ticket handed out so far.
#[tauri::command]
pub async fn sync_rotate_key(app: AppHandle) -> Result<String, String> {
    network::sync_rotate_key(observer(app)).await
}

/// Get the list of currently connected peers.
#[tauri::command]
pub async fn sync_peers() -> Result<Vec<network::PeerInfo>, String> {
    network::sync_peers().await
}

/// Get the current sync status.
#[tauri::command]
pub async fn sync_status() -> Result<SyncStatus, String> {
    network::sync_status().await
}
