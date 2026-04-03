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
