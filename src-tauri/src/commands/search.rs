use crate::document_formats::is_text_document;
use grep_matcher::Matcher;
use grep_regex::{RegexMatcher, RegexMatcherBuilder};
use grep_searcher::{BinaryDetection, SearcherBuilder, Sink, SinkMatch};
use ignore::{WalkBuilder, WalkState};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::ipc::Channel;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub path: String,
    pub line: u64,
    pub snippet: String,
    pub match_start: u32,
    pub match_length: u32,
}

#[derive(Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
#[allow(dead_code)]
pub enum SearchEvent {
    #[serde(rename_all = "camelCase")]
    Results { hits: Vec<SearchHit> },
    #[serde(rename_all = "camelCase")]
    Done { total_hits: u64, file_count: u64 },
    #[serde(rename_all = "camelCase")]
    Error { message: String },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchOptions {
    pub case_sensitive: bool,
    pub whole_word: bool,
    pub regex: bool,
}

const BATCH_SIZE: usize = 32;

#[tauri::command]
pub async fn workspace_search(
    root: String,
    query: String,
    options: SearchOptions,
    channel: Channel<SearchEvent>,
) -> Result<(), String> {
    if query.is_empty() {
        let _ = channel.send(SearchEvent::Done {
            total_hits: 0,
            file_count: 0,
        });
        return Ok(());
    }

    let pattern: String = match (options.regex, options.whole_word) {
        (true, true) => format!(r"\b(?:{}\b)", query),
        (true, false) => query.clone(),
        (false, true) => format!(r"\b{}\b", regex_escape(&query)),
        (false, false) => regex_escape(&query),
    };

    let matcher = RegexMatcherBuilder::new()
        .case_insensitive(!options.case_sensitive)
        .build(&pattern)
        .map_err(|e| format!("Invalid regex: {e}"))?;

    let matcher = Arc::new(matcher);
    let total_hits = Arc::new(AtomicU64::new(0));
    let file_count = Arc::new(AtomicU64::new(0));
    let root_path = std::path::PathBuf::from(&root);

    tauri::async_runtime::spawn_blocking(move || {
        // build_parallel() distributes the directory walk across all available cores.
        let walker = WalkBuilder::new(&root_path)
            .standard_filters(true)
            .follow_links(false)
            .hidden(false)
            // The vault's own folder (src/lib/vault-sync.ts): version history
            // and parked copies are .md files, but not documents.
            .filter_entry(|entry| entry.file_name() != ".lettera")
            .build_parallel();

        walker.run(|| {
            // This closure is called once per worker thread to create per-thread state.
            let mut state = PerThreadState::new(
                matcher.clone(),
                channel.clone(),
                total_hits.clone(),
                file_count.clone(),
            );

            Box::new(move |result| {
                let entry = match result {
                    Ok(e) => e,
                    Err(_) => return WalkState::Continue,
                };
                let path = entry.path();
                // The entry's own type, not its target's: a link to a file is
                // not followed, as it may lead out of the folder. The walker
                // already knows it, so this costs no stat either.
                let is_file = entry.file_type().is_some_and(|t| t.is_file());
                if !is_file || !is_text_document(path) {
                    return WalkState::Continue;
                }

                state.search_file(path);
                WalkState::Continue
            })
            // When this Box<dyn FnMut> is dropped (after run() returns),
            // `state` is dropped → PerThreadState::drop() flushes any remaining batch.
        });

        let _ = channel.send(SearchEvent::Done {
            total_hits: total_hits.load(Ordering::Relaxed),
            file_count: file_count.load(Ordering::Relaxed),
        });
    });

    Ok(())
}

struct PerThreadState {
    matcher: Arc<RegexMatcher>,
    channel: Channel<SearchEvent>,
    total_hits: Arc<AtomicU64>,
    file_count: Arc<AtomicU64>,
    searcher: grep_searcher::Searcher,
    batch: Vec<SearchHit>,
}

impl PerThreadState {
    fn new(
        matcher: Arc<RegexMatcher>,
        channel: Channel<SearchEvent>,
        total_hits: Arc<AtomicU64>,
        file_count: Arc<AtomicU64>,
    ) -> Self {
        Self {
            matcher,
            channel,
            total_hits,
            file_count,
            searcher: SearcherBuilder::new()
                .binary_detection(BinaryDetection::quit(b'\x00'))
                .line_number(true)
                .build(),
            batch: Vec::with_capacity(BATCH_SIZE),
        }
    }

    fn search_file(&mut self, path: &std::path::Path) {
        let path_str = path.to_string_lossy().into_owned();
        let mut file_had_hit = false;

        // Disjoint field borrows let the borrow checker see these as independent.
        let searcher = &mut self.searcher;
        let matcher_ref: &RegexMatcher = &self.matcher;
        let batch = &mut self.batch;
        let total_hits = &self.total_hits;
        let channel = &self.channel;

        {
            let mut sink = CollectSink {
                matcher: matcher_ref,
                path: &path_str,
                hits: batch,
                total_hits,
                channel,
                file_had_hit: &mut file_had_hit,
            };
            let _ = searcher.search_path(matcher_ref, path, &mut sink);
        }

        if file_had_hit {
            self.file_count.fetch_add(1, Ordering::Relaxed);
        }
    }
}

impl Drop for PerThreadState {
    fn drop(&mut self) {
        if !self.batch.is_empty() {
            let _ = self.channel.send(SearchEvent::Results {
                hits: std::mem::take(&mut self.batch),
            });
        }
    }
}

struct CollectSink<'a> {
    matcher: &'a RegexMatcher,
    path: &'a str,
    hits: &'a mut Vec<SearchHit>,
    total_hits: &'a AtomicU64,
    channel: &'a Channel<SearchEvent>,
    file_had_hit: &'a mut bool,
}

impl<'a> Sink for CollectSink<'a> {
    type Error = std::io::Error;

    fn matched(
        &mut self,
        _searcher: &grep_searcher::Searcher,
        mat: &SinkMatch<'_>,
    ) -> Result<bool, std::io::Error> {
        let line_bytes = mat.bytes();
        let line_str = std::str::from_utf8(line_bytes)
            .unwrap_or("")
            .trim_end_matches(['\n', '\r']);
        let line_number = mat.line_number().unwrap_or(0);

        let mut it_start = 0usize;
        while it_start <= line_str.len() {
            let remaining = &line_str.as_bytes()[it_start..];
            let m = match self.matcher.find(remaining) {
                Ok(Some(m)) => m,
                _ => break,
            };
            let abs_start = it_start + m.start();
            let abs_end = it_start + m.end();
            let match_len = abs_end - abs_start;
            if match_len == 0 {
                it_start = abs_end + 1;
                continue;
            }

            let snippet = build_snippet(line_str, abs_start, match_len);
            self.total_hits.fetch_add(1, Ordering::Relaxed);
            *self.file_had_hit = true;
            self.hits.push(SearchHit {
                path: self.path.to_string(),
                line: line_number,
                snippet: snippet.text,
                match_start: snippet.match_start as u32,
                match_length: match_len as u32,
            });

            if self.hits.len() >= BATCH_SIZE {
                let take = std::mem::take(self.hits);
                let _ = self.channel.send(SearchEvent::Results { hits: take });
            }

            it_start = abs_end;
        }
        Ok(true)
    }
}

struct Snippet {
    text: String,
    match_start: usize,
}

fn build_snippet(line: &str, match_start: usize, match_len: usize) -> Snippet {
    const PAD: usize = 20;
    let start_raw = match_start.saturating_sub(PAD);
    let end_raw = (match_start + match_len + PAD).min(line.len());
    let start = floor_char_boundary(line, start_raw);
    let end = ceil_char_boundary(line, end_raw);
    let prefix = if start > 0 { "…" } else { "" };
    let suffix = if end < line.len() { "…" } else { "" };
    let core = &line[start..end];
    Snippet {
        text: format!("{prefix}{core}{suffix}"),
        match_start: prefix.len() + (match_start - start),
    }
}

fn floor_char_boundary(s: &str, i: usize) -> usize {
    let mut i = i.min(s.len());
    while i > 0 && !s.is_char_boundary(i) {
        i -= 1;
    }
    i
}

fn ceil_char_boundary(s: &str, i: usize) -> usize {
    let mut i = i.min(s.len());
    while i < s.len() && !s.is_char_boundary(i) {
        i += 1;
    }
    i
}

fn regex_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        if matches!(
            c,
            '.' | '+'
                | '*'
                | '?'
                | '('
                | ')'
                | '|'
                | '['
                | ']'
                | '{'
                | '}'
                | '^'
                | '$'
                | '\\'
        ) {
            out.push('\\');
        }
        out.push(c);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;
    use std::sync::Mutex;
    use tauri::ipc::InvokeResponseBody;

    /// Searches `root` for `query` and returns the names of the files with a hit.
    fn files_with_hits(root: &std::path::Path, query: &str) -> Vec<String> {
        let (tx, rx) = mpsc::channel::<String>();
        let tx = Mutex::new(tx);
        let channel = Channel::new(move |body| {
            if let InvokeResponseBody::Json(json) = body {
                let _ = tx.lock().unwrap().send(json);
            }
            Ok(())
        });
        tauri::async_runtime::block_on(workspace_search(
            root.to_string_lossy().into_owned(),
            query.to_string(),
            SearchOptions {
                case_sensitive: false,
                whole_word: false,
                regex: false,
            },
            channel,
        ))
        .unwrap();

        let mut files = Vec::new();
        for json in rx.iter() {
            let event: serde_json::Value = serde_json::from_str(&json).unwrap();
            match event["type"].as_str() {
                Some("results") => {
                    for hit in event["hits"].as_array().unwrap() {
                        let path = std::path::Path::new(hit["path"].as_str().unwrap());
                        files.push(path.file_name().unwrap().to_string_lossy().into_owned());
                    }
                }
                Some("done") => break,
                _ => {}
            }
        }
        files.sort();
        files.dedup();
        files
    }

    #[test]
    fn searches_every_markdown_spelling_and_plain_text_but_not_code() {
        let dir = tempfile::tempdir().unwrap();
        let documents = ["a.md", "b.markdown", "c.mdx", "d.mdown", "e.MKD", "f.txt", "g.text"];
        for name in documents.iter().chain(&["h.py"]) {
            std::fs::write(dir.path().join(name), "una parola rara: zibaldone\n").unwrap();
        }

        assert_eq!(files_with_hits(dir.path(), "zibaldone"), documents);
    }

    // A link may lead out of the folder, where nothing else in Lettera reads.
    #[cfg(unix)]
    #[test]
    fn a_link_to_a_file_is_not_searched() {
        let outside = tempfile::tempdir().unwrap();
        let secret = outside.path().join("segreto.txt");
        std::fs::write(&secret, "password: zibaldone\n").unwrap();
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("a.md"), "zibaldone\n").unwrap();
        std::os::unix::fs::symlink(&secret, dir.path().join("appunti.md")).unwrap();

        assert_eq!(files_with_hits(dir.path(), "zibaldone"), ["a.md"]);
    }

    // Version history and parked copies are .md files too, but not documents.
    #[test]
    fn lettera_s_own_folder_is_not_searched() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("capitolo.md"), "zibaldone\n").unwrap();
        let versions = dir.path().join(".lettera").join("history").join("capitolo.md");
        std::fs::create_dir_all(&versions).unwrap();
        std::fs::write(versions.join("2026-10-24_120000.md"), "zibaldone\n").unwrap();

        assert_eq!(files_with_hits(dir.path(), "zibaldone"), ["capitolo.md"]);
    }
}
