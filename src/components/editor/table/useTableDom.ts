

type TableCellIndex = { row: number; col: number };

export function getTableCells(table: HTMLTableElement): HTMLTableCellElement[][] {
  return Array.from(table.rows).map((row) =>
    Array.from(row.cells) as HTMLTableCellElement[],
  );
}

export function getCellIndex(
  table: HTMLTableElement,
  cell: HTMLTableCellElement,
): TableCellIndex | null {
  const rows = getTableCells(table);
  for (let r = 0; r < rows.length; r++) {
    const cols = rows[r];
    if (!cols) continue;
    const c = cols.indexOf(cell);
    if (c >= 0) return { row: r, col: c };
  }
  return null;
}

export function getRectFromCells(cells: HTMLTableCellElement[]): DOMRect | null {
  if (cells.length === 0) return null;
  const rects = cells.map((c) => c.getBoundingClientRect());
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

export function isCellEmpty(cell: HTMLTableCellElement): boolean {
  const text = cell.textContent?.replace(/\u200b/g, "").trim() ?? "";
  return text.length === 0;
}
