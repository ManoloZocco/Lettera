use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};

use super::document::{CrdtDocument, DocumentMeta};

/// Manages the on-disk storage of CRDT documents.
///
/// Directory structure:
/// ```text
/// <data_dir>/sync/
///   ├── documents/
///   │   ├── <doc-id>.automerge   # CRDT binary (source of truth)
///   │   └── <doc-id>.md          # materialized markdown (for compatibility)
///   └── index.json               # document metadata index
/// ```
pub struct DocumentStore {
    /// Base directory for sync data
    base_dir: PathBuf,
    /// In-memory cache of loaded documents
    documents: Arc<RwLock<HashMap<String, CrdtDocument>>>,
}

impl DocumentStore {
    /// Create a new DocumentStore at the given base directory.
    pub fn new(base_dir: &Path) -> Result<Self, String> {
        let sync_dir = base_dir.join("sync").join("documents");
        fs::create_dir_all(&sync_dir)
            .map_err(|e| format!("Failed to create sync directory: {}", e))?;

        let store = Self {
            base_dir: base_dir.to_path_buf(),
            documents: Arc::new(RwLock::new(HashMap::new())),
        };

        // Load existing documents from disk
        store.load_all()?;

        Ok(store)
    }

    /// Get the sync documents directory path.
    fn docs_dir(&self) -> PathBuf {
        self.base_dir.join("sync").join("documents")
    }

    /// Path to the .automerge file for a document.
    fn automerge_path(&self, doc_id: &str) -> PathBuf {
        self.docs_dir().join(format!("{}.automerge", doc_id))
    }

    /// Path to the materialized .md file for a document.
    fn markdown_path(&self, doc_id: &str) -> PathBuf {
        self.docs_dir().join(format!("{}.md", doc_id))
    }

    /// Path to the index file.
    fn index_path(&self) -> PathBuf {
        self.base_dir.join("sync").join("index.json")
    }

    /// Load all documents from disk into memory.
    fn load_all(&self) -> Result<(), String> {
        let docs_dir = self.docs_dir();
        if !docs_dir.exists() {
            return Ok(());
        }

        let mut docs = self.documents.write()
            .map_err(|e| format!("Lock poisoned: {}", e))?;

        for entry in fs::read_dir(&docs_dir)
            .map_err(|e| format!("Failed to read sync directory: {}", e))?
        {
            let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
            let path = entry.path();

            if path.extension().and_then(|e| e.to_str()) == Some("automerge") {
                match fs::read(&path) {
                    Ok(bytes) => {
                        match CrdtDocument::load(&bytes) {
                            Ok(doc) => {
                                docs.insert(doc.id().to_string(), doc);
                            }
                            Err(e) => {
                                log::warn!("Failed to load CRDT document {}: {}", path.display(), e);
                            }
                        }
                    }
                    Err(e) => {
                        log::warn!("Failed to read {}: {}", path.display(), e);
                    }
                }
            }
        }

        log::info!("Loaded {} CRDT documents from disk", docs.len());
        Ok(())
    }

    /// Create a new document and persist it.
    pub fn create_document(&self, title: &str, content: &str) -> Result<DocumentMeta, String> {
        let mut doc = CrdtDocument::new(title, content);
        let meta = doc.meta();

        // Persist to disk
        self.save_document_internal(&mut doc)?;

        // Add to in-memory cache
        let mut docs = self.documents.write()
            .map_err(|e| format!("Lock poisoned: {}", e))?;
        docs.insert(doc.id().to_string(), doc);
        drop(docs);

        // Update index
        self.update_index()?;

        Ok(meta)
    }

    /// Get a document by ID.
    pub fn get_document(&self, doc_id: &str) -> Result<Option<DocumentData>, String> {
        let docs = self.documents.read()
            .map_err(|e| format!("Lock poisoned: {}", e))?;

        Ok(docs.get(doc_id).map(|doc| DocumentData {
            id: doc.id().to_string(),
            title: doc.title(),
            content: doc.content(),
            meta: doc.meta(),
        }))
    }

    /// Update a document's content.
    pub fn update_content(&self, doc_id: &str, new_content: &str) -> Result<(), String> {
        let mut docs = self.documents.write()
            .map_err(|e| format!("Lock poisoned: {}", e))?;

        let doc = docs.get_mut(doc_id)
            .ok_or_else(|| format!("Document not found: {}", doc_id))?;

        doc.set_content(new_content);
        self.save_document_internal(doc)?;
        drop(docs);
        self.update_index()?;

        Ok(())
    }

    /// Update a document's title.
    pub fn update_title(&self, doc_id: &str, new_title: &str) -> Result<(), String> {
        let mut docs = self.documents.write()
            .map_err(|e| format!("Lock poisoned: {}", e))?;

        let doc = docs.get_mut(doc_id)
            .ok_or_else(|| format!("Document not found: {}", doc_id))?;

        doc.set_title(new_title);
        self.save_document_internal(doc)?;
        drop(docs);
        self.update_index()?;

        Ok(())
    }

    /// List all document metadata.
    pub fn list_documents(&self) -> Result<Vec<DocumentMeta>, String> {
        let docs = self.documents.read()
            .map_err(|e| format!("Lock poisoned: {}", e))?;

        let mut metas: Vec<DocumentMeta> = docs.values().map(|d| d.meta()).collect();
        metas.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));

        Ok(metas)
    }

    /// Delete a document.
    pub fn delete_document(&self, doc_id: &str) -> Result<(), String> {
        // Remove from memory
        let mut docs = self.documents.write()
            .map_err(|e| format!("Lock poisoned: {}", e))?;
        docs.remove(doc_id);
        drop(docs);

        // Remove files from disk
        let automerge_path = self.automerge_path(doc_id);
        let markdown_path = self.markdown_path(doc_id);

        if automerge_path.exists() {
            fs::remove_file(&automerge_path)
                .map_err(|e| format!("Failed to remove .automerge file: {}", e))?;
        }
        if markdown_path.exists() {
            fs::remove_file(&markdown_path)
                .map_err(|e| format!("Failed to remove .md file: {}", e))?;
        }

        self.update_index()?;
        Ok(())
    }

    // ── Private helpers ─────────────────────────────────────

    /// Save a document to disk (both .automerge and materialized .md).
    fn save_document_internal(&self, doc: &mut CrdtDocument) -> Result<(), String> {
        let doc_id = doc.id().to_string();

        // Save CRDT binary
        let bytes = doc.save();
        fs::write(self.automerge_path(&doc_id), &bytes)
            .map_err(|e| format!("Failed to write .automerge file: {}", e))?;

        // Materialize as markdown
        let md_content = self.materialize_markdown(doc);
        fs::write(self.markdown_path(&doc_id), &md_content)
            .map_err(|e| format!("Failed to write .md file: {}", e))?;

        Ok(())
    }

    /// Convert a CRDT document to markdown format.
    fn materialize_markdown(&self, doc: &mut CrdtDocument) -> String {
        let title = doc.title();
        let content = doc.content();

        if title.is_empty() {
            content
        } else {
            format!("# {}\n\n{}", title, content)
        }
    }

    /// Update the index.json file with current document metadata.
    fn update_index(&self) -> Result<(), String> {
        let docs = self.documents.read()
            .map_err(|e| format!("Lock poisoned: {}", e))?;

        let metas: Vec<DocumentMeta> = docs.values().map(|d| d.meta()).collect();
        let json = serde_json::to_string_pretty(&metas)
            .map_err(|e| format!("Failed to serialize index: {}", e))?;

        // Ensure sync directory exists
        let sync_dir = self.base_dir.join("sync");
        fs::create_dir_all(&sync_dir)
            .map_err(|e| format!("Failed to create sync directory: {}", e))?;

        fs::write(self.index_path(), json)
            .map_err(|e| format!("Failed to write index: {}", e))?;

        Ok(())
    }
}

/// Data returned when reading a document.
#[derive(Debug, Clone, serde::Serialize)]
pub struct DocumentData {
    pub id: String,
    pub title: String,
    pub content: String,
    pub meta: DocumentMeta,
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn test_create_and_get_document() {
        let dir = tempdir().unwrap();
        let store = DocumentStore::new(dir.path()).unwrap();

        let meta = store.create_document("Test Doc", "Hello world").unwrap();
        assert_eq!(meta.title, "Test Doc");

        let data = store.get_document(&meta.id).unwrap().unwrap();
        assert_eq!(data.title, "Test Doc");
        assert_eq!(data.content, "Hello world");
    }

    #[test]
    fn test_list_documents() {
        let dir = tempdir().unwrap();
        let store = DocumentStore::new(dir.path()).unwrap();

        store.create_document("Doc A", "Content A").unwrap();
        store.create_document("Doc B", "Content B").unwrap();

        let list = store.list_documents().unwrap();
        assert_eq!(list.len(), 2);
    }

    #[test]
    fn test_update_content() {
        let dir = tempdir().unwrap();
        let store = DocumentStore::new(dir.path()).unwrap();

        let meta = store.create_document("Test", "Original").unwrap();
        store.update_content(&meta.id, "Updated").unwrap();

        let data = store.get_document(&meta.id).unwrap().unwrap();
        assert_eq!(data.content, "Updated");
    }

    #[test]
    fn test_persistence() {
        let dir = tempdir().unwrap();

        // Create a document
        let meta = {
            let store = DocumentStore::new(dir.path()).unwrap();
            store.create_document("Persistent", "Will survive restart").unwrap()
        };

        // Create a new store (simulating app restart)
        let store2 = DocumentStore::new(dir.path()).unwrap();
        let data = store2.get_document(&meta.id).unwrap().unwrap();
        assert_eq!(data.title, "Persistent");
        assert_eq!(data.content, "Will survive restart");
    }

    #[test]
    fn test_delete_document() {
        let dir = tempdir().unwrap();
        let store = DocumentStore::new(dir.path()).unwrap();

        let meta = store.create_document("To Delete", "Goodbye").unwrap();
        assert_eq!(store.list_documents().unwrap().len(), 1);

        store.delete_document(&meta.id).unwrap();
        assert_eq!(store.list_documents().unwrap().len(), 0);
    }

    #[test]
    fn test_markdown_materialization() {
        let dir = tempdir().unwrap();
        let store = DocumentStore::new(dir.path()).unwrap();

        let meta = store.create_document("My Title", "# Heading\n\nSome text").unwrap();

        let md_path = dir.path().join("sync").join("documents").join(format!("{}.md", meta.id));
        let md_content = fs::read_to_string(&md_path).unwrap();
        assert!(md_content.starts_with("# My Title"));
        assert!(md_content.contains("# Heading"));
    }
}
