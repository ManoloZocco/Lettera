use automerge::{AutoCommit, ObjType, ReadDoc, transaction::Transactable, ROOT};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// True when `id` is one of the UUIDs this app generates for its documents.
///
/// Every id becomes part of a file name, so anything else — a path separator, a
/// `..`, a Windows drive letter — is rejected at the door rather than sanitized:
/// the app only ever produces UUIDs, so nothing legitimate is turned away.
pub fn is_valid_document_id(id: &str) -> bool {
    Uuid::parse_str(id).is_ok()
}

/// Metadata for a synced document (stored alongside the CRDT binary).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentMeta {
    pub id: String,
    pub title: String,
    pub created_at: i64,
    pub updated_at: i64,
}

/// A CRDT-backed document that stores title + content as Automerge objects.
///
/// Structure:
/// ```json
/// {
///   "id": "uuid-string",
///   "title": "text object",
///   "content": "text object",
///   "created_at": 1234567890,
///   "updated_at": 1234567890
/// }
/// ```
pub struct CrdtDocument {
    pub doc: AutoCommit,
    pub id: String,
}

impl CrdtDocument {
    /// Create a new document with the given title and initial content.
    pub fn new(title: &str, content: &str) -> Self {
        let id = Uuid::new_v4().to_string();
        let mut doc = AutoCommit::new();

        // Store document ID
        let _ = doc.put(ROOT, "id", id.as_str());

        // Create title as a Text object for character-level CRDT merge
        let title_obj = doc.put_object(ROOT, "title", ObjType::Text).unwrap();
        if !title.is_empty() {
            let _ = doc.splice_text(&title_obj, 0, 0, title);
        }

        // Create content as a Text object
        let content_obj = doc.put_object(ROOT, "content", ObjType::Text).unwrap();
        if !content.is_empty() {
            let _ = doc.splice_text(&content_obj, 0, 0, content);
        }

        // Timestamps
        let now = chrono::Utc::now().timestamp_millis();
        let _ = doc.put(ROOT, "created_at", now);
        let _ = doc.put(ROOT, "updated_at", now);

        Self { doc, id }
    }

    /// Load a document from saved bytes.
    ///
    /// The bytes may come straight off the network, so the id is validated
    /// before anything else touches it: it ends up in a file name, and a peer
    /// that could put `../` in there would be writing wherever it liked.
    pub fn load(bytes: &[u8]) -> Result<Self, String> {
        let doc = AutoCommit::load(bytes).map_err(|e| format!("Failed to load CRDT document: {}", e))?;

        let id = doc.get(ROOT, "id")
            .map_err(|e| format!("Failed to read document ID: {}", e))?
            .and_then(|(v, _)| match v {
                automerge::Value::Scalar(s) => s.to_str().map(|s| s.to_string()),
                _ => None,
            })
            .ok_or_else(|| "Document missing ID field".to_string())?;

        if !is_valid_document_id(&id) {
            return Err(format!("Document has a malformed ID: {id}"));
        }

        Ok(Self { doc, id })
    }

    /// Save the document to bytes.
    pub fn save(&mut self) -> Vec<u8> {
        self.doc.save()
    }

    /// Get the document ID.
    pub fn id(&self) -> &str {
        &self.id
    }

    /// Get the current title text.
    pub fn title(&self) -> String {
        self.get_text_field("title")
    }

    /// Get the current content text.
    pub fn content(&self) -> String {
        self.get_text_field("content")
    }

    /// Get the created_at timestamp.
    pub fn created_at(&self) -> i64 {
        self.get_i64_field("created_at").unwrap_or(0)
    }

    /// Get the updated_at timestamp.
    pub fn updated_at(&self) -> i64 {
        self.get_i64_field("updated_at").unwrap_or(0)
    }

    /// Get document metadata.
    pub fn meta(&self) -> DocumentMeta {
        DocumentMeta {
            id: self.id.clone(),
            title: self.title(),
            created_at: self.created_at(),
            updated_at: self.updated_at(),
        }
    }

    /// Set the title. This creates a character-level CRDT operation.
    pub fn set_title(&mut self, new_title: &str) {
        self.replace_text_field("title", new_title);
        self.touch_updated_at();
    }

    /// Set the content. This creates character-level CRDT operations.
    pub fn set_content(&mut self, new_content: &str) {
        self.replace_text_field("content", new_content);
        self.touch_updated_at();
    }

    // ── Private helpers ─────────────────────────────────────

    fn get_text_field(&self, field: &str) -> String {
        match self.doc.get(ROOT, field) {
            Ok(Some((automerge::Value::Object(ObjType::Text), obj_id))) => {
                self.doc.text(&obj_id).unwrap_or_default()
            }
            _ => String::new(),
        }
    }

    fn get_i64_field(&self, field: &str) -> Option<i64> {
        self.doc.get(ROOT, field).ok().flatten().and_then(|(v, _)| match v {
            automerge::Value::Scalar(s) => {
                if let automerge::ScalarValue::Int(i) = s.as_ref() {
                    Some(*i)
                } else {
                    None
                }
            }
            _ => None,
        })
    }

    fn replace_text_field(&mut self, field: &str, new_text: &str) {
        // Remove old text object and create a new one
        let obj = match self.doc.put_object(ROOT, field, ObjType::Text) {
            Ok(obj) => obj,
            Err(_) => return,
        };
        // Use splice_text for efficient text insertion
        if !new_text.is_empty() {
            let _ = self.doc.splice_text(&obj, 0, 0, new_text);
        }
    }

    fn touch_updated_at(&mut self) {
        let now = chrono::Utc::now().timestamp_millis();
        let _ = self.doc.put(ROOT, "updated_at", now);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_create_document() {
        let doc = CrdtDocument::new("Test Title", "Hello, world!");
        assert_eq!(doc.title(), "Test Title");
        assert_eq!(doc.content(), "Hello, world!");
        assert!(!doc.id().is_empty());
    }

    #[test]
    fn test_save_and_load() {
        let mut doc = CrdtDocument::new("My Doc", "Some content");
        let bytes = doc.save();

        let loaded = CrdtDocument::load(&bytes).unwrap();
        assert_eq!(loaded.id(), doc.id());
        assert_eq!(loaded.title(), "My Doc");
        assert_eq!(loaded.content(), "Some content");
    }

    #[test]
    fn test_merge_concurrent_edits() {
        // Create a document
        let mut doc = CrdtDocument::new("Title", "Hello");
        let bytes = doc.save();

        // Simulate two devices loading the same document
        let mut doc_a = CrdtDocument::load(&bytes).unwrap();
        let mut doc_b = CrdtDocument::load(&bytes).unwrap();

        // Device A changes the content
        doc_a.set_content("Hello from A");

        // Device B changes the title
        doc_b.set_title("New Title from B");

        // Merge B into A
        let mut b_doc = doc_b.doc.clone();
        doc_a.doc.merge(&mut b_doc).unwrap();

        // Both changes should be present
        assert_eq!(doc_a.title(), "New Title from B");
        assert_eq!(doc_a.content(), "Hello from A");
    }

}
