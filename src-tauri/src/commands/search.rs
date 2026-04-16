use grep_matcher::Matcher;
use grep_regex::{RegexMatcher, RegexMatcherBuilder};
use grep_searcher::{BinaryDetection, SearcherBuilder, Sink, SinkMatch};
use ignore::WalkBuilder;
use serde::{Deserialize, Serialize};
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
#[allow(dead_code)] // `Error` is reserved for future failure reporting via the channel.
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

    // `regex: false` escapes the query so it's treated as a literal string.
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

    let root_path = std::path::PathBuf::from(&root);

    // Offload the walk + search so we never block the async runtime.
    tauri::async_runtime::spawn_blocking(move || {
        let mut searcher = SearcherBuilder::new()
            .binary_detection(BinaryDetection::quit(b'\x00'))
            .line_number(true)
            .build();

        let walker = WalkBuilder::new(&root_path)
            .standard_filters(true) // respects .gitignore, .ignore, hidden rules
            .follow_links(false)
            .hidden(false)
            .build();

        let allowed_exts = ["md", "markdown", "txt"];
        let mut total_hits: u64 = 0;
        let mut file_count: u64 = 0;
        let mut batch: Vec<SearchHit> = Vec::with_capacity(32);
        const BATCH_SIZE: usize = 32;

        for result in walker {
            let entry = match result {
                Ok(e) => e,
                Err(_) => continue,
            };
            let path = entry.path();
            if !path.is_file() {
                continue;
            }

            let ext_ok = path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| allowed_exts.contains(&e.to_ascii_lowercase().as_str()))
                .unwrap_or(false);
            if !ext_ok {
                continue;
            }

            let mut file_had_hit = false;
            let path_str = path.to_string_lossy().into_owned();

            {
                let mut sink = CollectSink {
                    matcher: &matcher,
                    path: &path_str,
                    hits: &mut batch,
                    totals: &mut total_hits,
                    channel: &channel,
                    file_had_hit: &mut file_had_hit,
                    batch_size: BATCH_SIZE,
                };

                let _ = searcher.search_path(&matcher, path, &mut sink);
            }

            if file_had_hit {
                file_count += 1;
            }
        }

        if !batch.is_empty() {
            let _ = channel.send(SearchEvent::Results {
                hits: std::mem::take(&mut batch),
            });
        }
        let _ = channel.send(SearchEvent::Done {
            total_hits,
            file_count,
        });
    });

    Ok(())
}

struct CollectSink<'a> {
    matcher: &'a RegexMatcher,
    path: &'a str,
    hits: &'a mut Vec<SearchHit>,
    totals: &'a mut u64,
    channel: &'a Channel<SearchEvent>,
    file_had_hit: &'a mut bool,
    batch_size: usize,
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
            .trim_end_matches(|c| c == '\n' || c == '\r');
        let line_number = mat.line_number().unwrap_or(0);

        // Walk every match on this line; grep-searcher only guarantees one per call.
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
            *self.totals += 1;
            *self.file_had_hit = true;
            self.hits.push(SearchHit {
                path: self.path.to_string(),
                line: line_number,
                snippet: snippet.text,
                match_start: snippet.match_start as u32,
                match_length: match_len as u32,
            });

            if self.hits.len() >= self.batch_size {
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
    // Snap to UTF-8 char boundaries so we never slice through a multibyte codepoint.
    let start = floor_char_boundary(line, start_raw);
    let end = ceil_char_boundary(line, end_raw);
    let prefix = if start > 0 { "…" } else { "" };
    let suffix = if end < line.len() { "…" } else { "" };
    let core = &line[start..end];
    let text = format!("{prefix}{core}{suffix}");
    // match_start is an offset into the rendered snippet (not the original line).
    Snippet {
        text,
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
