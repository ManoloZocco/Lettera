export type TableAreaSelection = {
  type: "area";
  anchorCellPos: number;
  headCellPos: number;
};

export type TableRowSelection = {
  type: "row";
  rowIndex: number;
};

export type TableColumnSelection = {
  type: "column";
  columnIndex: number;
};

export type TableSelectionModel =
  | TableAreaSelection
  | TableRowSelection
  | TableColumnSelection;

export function isAreaSelection(
  selection: TableSelectionModel | null,
): selection is TableAreaSelection {
  return !!selection && selection.type === "area";
}

export function sameSelection(
  a: TableSelectionModel | null,
  b: TableSelectionModel | null,
): boolean {
  if (a === b) return true;
  if (!a || !b || a.type !== b.type) return false;
  if (a.type === "area" && b.type === "area") {
    return a.anchorCellPos === b.anchorCellPos && a.headCellPos === b.headCellPos;
  }
  if (a.type === "row" && b.type === "row") {
    return a.rowIndex === b.rowIndex;
  }
  if (a.type === "column" && b.type === "column") {
    return a.columnIndex === b.columnIndex;
  }
  return false;
}
