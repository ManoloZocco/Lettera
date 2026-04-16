/// <reference lib="webworker" />

import {
  buildSearchRegex,
  buildSnippet,
  type SearchHit,
  type SearchOptions,
} from "@/lib/workspace-search";

type SeedMessage = {
  type: "seed";
  files: { path: string; content: string }[];
  /** Append to existing index (true) or replace it (false). */
  append?: boolean;
};

type QueryMessage = {
  type: "query";
  query: string;
  options: SearchOptions;
  /** Bumped on every new query so the main thread can discard stale batches. */
  requestId: number;
};

type ClearMessage = { type: "clear" };

type InMessage = SeedMessage | QueryMessage | ClearMessage;

type OutMessage =
  | { type: "progress"; indexed: number; total: number }
  | { type: "results"; requestId: number; hits: SearchHit[] }
  | { type: "done"; requestId: number; totalHits: number; fileCount: number };

interface IndexEntry {
  content: string;
  lines: string[];
}

const ctx = self as DedicatedWorkerGlobalScope;
const index = new Map<string, IndexEntry>();
const BATCH_SIZE = 20;

function post(msg: OutMessage) {
  ctx.postMessage(msg);
}

function runQuery(msg: QueryMessage) {
  const { query, options, requestId } = msg;
  const regex = buildSearchRegex(query, options);
  const totalFiles = index.size;
  if (!regex) {
    post({ type: "done", requestId, totalHits: 0, fileCount: 0 });
    return;
  }

  let batch: SearchHit[] = [];
  let totalHits = 0;
  let matchedFiles = 0;

  for (const [path, entry] of index) {
    let fileHadHit = false;
    for (let i = 0; i < entry.lines.length; i++) {
      const lineText = entry.lines[i] ?? "";
      regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(lineText)) !== null) {
        fileHadHit = true;
        totalHits++;
        batch.push(
          buildSnippet(path, i + 1, lineText, match.index, match[0].length),
        );
        if (batch.length >= BATCH_SIZE) {
          post({ type: "results", requestId, hits: batch });
          batch = [];
        }
        if (match[0].length === 0) regex.lastIndex++;
      }
    }
    if (fileHadHit) matchedFiles++;
  }

  if (batch.length > 0) {
    post({ type: "results", requestId, hits: batch });
  }
  post({ type: "done", requestId, totalHits, fileCount: matchedFiles });
  void totalFiles;
}

function seed(msg: SeedMessage) {
  if (!msg.append) index.clear();
  for (const file of msg.files) {
    index.set(file.path, {
      content: file.content,
      lines: file.content.split("\n"),
    });
  }
  post({ type: "progress", indexed: index.size, total: index.size });
}

ctx.onmessage = (event: MessageEvent<InMessage>) => {
  const msg = event.data;
  switch (msg.type) {
    case "seed":
      seed(msg);
      break;
    case "query":
      runQuery(msg);
      break;
    case "clear":
      index.clear();
      break;
  }
};

export {};
