pub mod document;
pub mod storage;

use std::sync::Mutex;
use once_cell::sync::Lazy;
use storage::{DocumentStore, DocumentData};
use document::DocumentMeta;

/// Global document store, initialized on first use.
/// Uses the platform config directory: ~/Library/Application Support/lettera/ (macOS)
static DOCUMENT_STORE: Lazy<Mutex<Option<DocumentStore>>> = Lazy::new(|| Mutex::new(None));

/// Get or initialize the document store.
fn get_store() -> Result<std::sync::MutexGuard<'static, Option<DocumentStore>>, String> {
    let mut guard = DOCUMENT_STORE.lock()
        .map_err(|e| format!("Store lock poisoned: {}", e))?;

    if guard.is_none() {
        let config_dir = dirs::config_dir()
            .ok_or_else(|| "Could not determine config directory".to_string())?
            .join("lettera");

        let store = DocumentStore::new(&config_dir)?;
        *guard = Some(store);
    }

    Ok(guard)
}

/// Get the document store reference (for use in commands).
fn with_store<F, R>(f: F) -> Result<R, String>
where
    F: FnOnce(&DocumentStore) -> Result<R, String>,
{
    let guard = get_store()?;
    let store = guard.as_ref().ok_or("Document store not initialized")?;
    f(store)
}

// ── Tauri Commands ────────────────────────────────────────

/// Create a new CRDT-synced document.
#[tauri::command]
pub fn sync_create_document(title: String, content: String) -> Result<DocumentMeta, String> {
    with_store(|store| store.create_document(&title, &content))
}

/// Get a document's content by ID.
#[tauri::command]
pub fn sync_get_document(doc_id: String) -> Result<Option<DocumentData>, String> {
    with_store(|store| store.get_document(&doc_id))
}

/// Update a document's content.
#[tauri::command]
pub fn sync_update_content(doc_id: String, content: String) -> Result<(), String> {
    with_store(|store| store.update_content(&doc_id, &content))
}

/// Update a document's title.
#[tauri::command]
pub fn sync_update_title(doc_id: String, title: String) -> Result<(), String> {
    with_store(|store| store.update_title(&doc_id, &title))
}

/// List all synced document metadata.
#[tauri::command]
pub fn sync_list_documents() -> Result<Vec<DocumentMeta>, String> {
    with_store(|store| store.list_documents())
}

/// Delete a synced document.
#[tauri::command]
pub fn sync_delete_document(doc_id: String) -> Result<(), String> {
    with_store(|store| store.delete_document(&doc_id))
}

/// Get the sync data directory path.
#[tauri::command]
pub fn sync_get_data_dir() -> Result<String, String> {
    let config_dir = dirs::config_dir()
        .ok_or_else(|| "Could not determine config directory".to_string())?
        .join("lettera")
        .join("sync");

    Ok(config_dir.to_string_lossy().to_string())
}
