import type { Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useTranslation } from "react-i18next";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, Ellipsis, Plus } from "lucide-react";
import { getCellIndex, getTableCells, isCellEmpty } from "./table/useTableDom";

interface TableHandlesProps {
  editor: Editor;
  tableController: {
    setRowSelection: (rowIndex: number) => void;
    setColumnSelection: (columnIndex: number) => void;
    clearCurrentArea: () => void;
    pasteMatrixInCurrentArea: (matrix: string[][]) => void;
  };
}

interface TableRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isEditorViewReady(editor: any): boolean {
  try {
    return !!(editor && !editor.isDestroyed && editor.view && editor.view.dom);
  } catch {
    return false;
  }
}

export function TableHandles({ editor, tableController }: TableHandlesProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [rect, setRect] = useState<TableRect | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tableStyle, setTableStyle] = useState<{ density: string; borders: string }>({
    density: "comfortable",
    borders: "all",
  });
  const hoveredTableRef = useRef<HTMLTableElement | null>(null);
  const hoveredCellRef = useRef<HTMLTableCellElement | null>(null);
  const handlesRootRef = useRef<HTMLDivElement | null>(null);
  const overHandlesRef = useRef(false);
  const focusedTableRef = useRef<HTMLTableElement | null>(null);
  const focusedCellRef = useRef<HTMLTableCellElement | null>(null);
  const [dragPreview, setDragPreview] = useState<{ axis: "row" | "column"; count: number } | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; left: number } | null>(null);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- menuOpen is read via closure; forced re-memo would trigger unwanted re-positioning
  const updatePosition = useCallback(() => {
    const tableEl = hoveredTableRef.current ?? focusedTableRef.current;
    if (!tableEl) {
      if (!overHandlesRef.current && !menuOpen) {
        setVisible(false);
      }
      setRect(null);
      return;
    }
    const bounds = tableEl.getBoundingClientRect();
    setRect({
      top: bounds.top,
      left: bounds.left,
      width: bounds.width,
      height: bounds.height,
    });
    const cell = hoveredCellRef.current ?? focusedCellRef.current;
    if (cell) {
      const cellRect = cell.getBoundingClientRect();
      // Center of top edge (midpoint between top-left and top-right vertices)
      setMenuAnchor({
        top: cellRect.top - 12,
        left: cellRect.left + cellRect.width / 2,
      });
    } else {
      setMenuAnchor({
        top: bounds.top - 12,
        left: bounds.left + bounds.width / 2,
      });
    }
    setVisible(true);
  }, []);

  const updateFocusedTable = useCallback(() => {
    if (!editor || !isEditorViewReady(editor)) return;
    if (!editor.isActive("table")) {
      focusedTableRef.current = null;
      if (!hoveredTableRef.current && !overHandlesRef.current) {
        setVisible(false);
        setRect(null);
      }
      return;
    }

    const { from } = editor.state.selection;
    const coords = editor.view.coordsAtPos(from);
    const centerX = Math.max(coords.left + 2, 0);
    const centerY = Math.max((coords.top + coords.bottom) / 2, 0);
    const fromPoint = document.elementFromPoint(centerX, centerY);
    const tableFromSelection = fromPoint?.closest("div.tableWrapper table, table.lettera-table") as HTMLTableElement | null;
    const cellFromSelection = fromPoint?.closest("td,th") as HTMLTableCellElement | null;

    focusedTableRef.current = tableFromSelection;
    focusedCellRef.current = cellFromSelection;
    if (tableFromSelection) {
      hoveredTableRef.current = tableFromSelection;
      updatePosition();
    }
  }, [editor, updatePosition]);

  useEffect(() => {
    if (!editor || !isEditorViewReady(editor)) return;
    const dom = editor.view.dom;
    const onMouseMove = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const nextTable = target?.closest("div.tableWrapper table, table.lettera-table") as HTMLTableElement | null;
      const nextCell = target?.closest("td,th") as HTMLTableCellElement | null;
      if (nextTable) {
        hoveredTableRef.current = nextTable;
        if (nextCell) hoveredCellRef.current = nextCell;
        updatePosition();
      } else {
        if (overHandlesRef.current || focusedTableRef.current || menuOpen) {
          return;
        }
        hoveredTableRef.current = null;
        hoveredCellRef.current = null;
        setVisible(false);
        setRect(null);
      }
    };
    const onMouseLeave = (event: MouseEvent) => {
      const related = event.relatedTarget as Node | null;
      if (related && handlesRootRef.current?.contains(related)) return;
      hoveredTableRef.current = null;
      hoveredCellRef.current = null;
      if (!overHandlesRef.current && !focusedTableRef.current && !menuOpen) {
        setVisible(false);
        setRect(null);
      }
    };
    dom.addEventListener("mousemove", onMouseMove);
    dom.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    const onSelectionChange = () => {
      updateFocusedTable();
    };
    editor.on("selectionUpdate", onSelectionChange);

    return () => {
      dom.removeEventListener("mousemove", onMouseMove);
      dom.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      editor.off("selectionUpdate", onSelectionChange);
    };
  }, [editor, menuOpen, updateFocusedTable, updatePosition]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs internal state with external editor selection on mount/update
    updateFocusedTable();
  }, [updateFocusedTable]);

  if (!editor || !isEditorViewReady(editor) || !visible || !rect) return null;

  const focusHoveredTable = () => {
    // Prefer the cell currently under the pointer (hover tracking), otherwise fall back to the cell
    // under a point close to the top-left of the table.
    const fallbackFocusLeft = rect.left + 8;
    const fallbackFocusTop = rect.top + 8;
    const el = document.elementFromPoint(fallbackFocusLeft, fallbackFocusTop);
    const cellFromPoint = el?.closest("td,th") as HTMLTableCellElement | null;
    const targetCell = hoveredCellRef.current ?? focusedCellRef.current ?? cellFromPoint;

    if (targetCell) {
      focusCell(targetCell);
      return;
    }

    // Fallback: use previous coordinate-based approach if no cell is known.
    const pos = editor.view.posAtCoords({
      left: fallbackFocusLeft,
      top: fallbackFocusTop,
    });
    if (pos) {
      editor.chain().focus().setTextSelection(pos.pos).run();
    } else {
      editor.chain().focus().run();
    }
  };

  const focusCell = (cell: HTMLTableCellElement | null) => {
    if (!cell) return;
    const r = cell.getBoundingClientRect();
    const pos = editor.view.posAtCoords({
      left: r.left + 8,
      top: r.top + Math.max(8, r.height / 2),
    });
    if (pos) {
      editor.chain().focus().setTextSelection(pos.pos).run();
    }
  };

  const withFocusedRow = (fn: (rowIndex: number, table: HTMLTableElement) => void) => {
    const table = hoveredTableRef.current ?? focusedTableRef.current;
    const cell = hoveredCellRef.current ?? focusedCellRef.current;
    if (!table || !cell) return;
    const idx = getCellIndex(table, cell);
    if (!idx) return;
    fn(idx.row, table);
  };

  const withFocusedColumn = (fn: (colIndex: number, table: HTMLTableElement) => void) => {
    const table = hoveredTableRef.current ?? focusedTableRef.current;
    const cell = hoveredCellRef.current ?? focusedCellRef.current;
    if (!table || !cell) return;
    const idx = getCellIndex(table, cell);
    if (!idx) return;
    fn(idx.col, table);
  };

  const buttonCls =
    "fixed z-[55] h-6 w-6 rounded-full border border-border/70 bg-background/85 text-muted-foreground shadow-sm backdrop-blur-xs transition-all hover:border-primary/50 hover:bg-accent hover:text-foreground";
  const menuItemCls =
    "flex cursor-pointer items-center rounded-sm px-2 py-1.5 text-xs text-popover-foreground outline-hidden data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50";
  const canDeleteRow = editor.can().deleteRow();
  const canDeleteColumn = editor.can().deleteColumn();
  const canDeleteTable = editor.can().deleteTable();

  const runDeleteRow = () => {
    withFocusedRow((rowIdx, table) => {
      const rowCell = getTableCells(table)[rowIdx]?.[0] ?? null;
      focusCell(rowCell);
      editor.chain().focus().deleteRow().run();
    });
  };
  const runDeleteColumn = () => {
    withFocusedColumn((colIdx, table) => {
      const colCell = getTableCells(table)[0]?.[colIdx] ?? null;
      focusCell(colCell);
      editor.chain().focus().deleteColumn().run();
    });
  };
  const runDeleteTable = () => {
    focusHoveredTable();
    editor.chain().focus().deleteTable().run();
  };

  const runInsertRowBefore = () => {
    withFocusedRow((rowIdx, table) => {
      focusCell(getTableCells(table)[rowIdx]?.[0] ?? null);
      editor.chain().focus().addRowBefore().run();
    });
  };
  const runInsertRowAfter = () => {
    withFocusedRow((rowIdx, table) => {
      focusCell(getTableCells(table)[rowIdx]?.[0] ?? null);
      editor.chain().focus().addRowAfter().run();
    });
  };
  const runInsertColumnBefore = () => {
    withFocusedColumn((colIdx, table) => {
      focusCell(getTableCells(table)[0]?.[colIdx] ?? null);
      editor.chain().focus().addColumnBefore().run();
    });
  };
  const runInsertColumnAfter = () => {
    withFocusedColumn((colIdx, table) => {
      focusCell(getTableCells(table)[0]?.[colIdx] ?? null);
      editor.chain().focus().addColumnAfter().run();
    });
  };

  const runDuplicateRow = () => {
    withFocusedRow((rowIdx, table) => {
      const sourceTexts = (getTableCells(table)[rowIdx] ?? []).map((c) => c.textContent ?? "");
      focusCell(getTableCells(table)[rowIdx]?.[0] ?? null);
      editor.chain().focus().addRowAfter().run();
      tableController.setRowSelection(rowIdx + 1);
      tableController.pasteMatrixInCurrentArea([sourceTexts]);
    });
  };

  const runDuplicateColumn = () => {
    withFocusedColumn((colIdx, table) => {
      const rows = getTableCells(table);
      const sourceTexts = rows.map((row) => row[colIdx]?.textContent ?? "");
      focusCell(rows[0]?.[colIdx] ?? null);
      editor.chain().focus().addColumnAfter().run();
      tableController.setColumnSelection(colIdx + 1);
      tableController.pasteMatrixInCurrentArea(sourceTexts.map((v) => [v]));
    });
  };

  const runClearRow = () => {
    withFocusedRow((rowIdx) => {
      tableController.setRowSelection(rowIdx);
      tableController.clearCurrentArea();
    });
  };

  const runClearColumn = () => {
    withFocusedColumn((colIdx) => {
      tableController.setColumnSelection(colIdx);
      tableController.clearCurrentArea();
    });
  };

  const runSetRowBackground = (color: string | null) => {
    withFocusedRow((rowIdx) => {
      tableController.setRowSelection(rowIdx);
      editor.chain().focus().setCellAttribute("backgroundColor", color).run();
    });
  };

  const runSetColumnBackground = (color: string | null) => {
    withFocusedColumn((colIdx) => {
      tableController.setColumnSelection(colIdx);
      editor.chain().focus().setCellAttribute("backgroundColor", color).run();
    });
  };

  const runSetDensity = (density: "compact" | "comfortable" | "prose") => {
    focusHoveredTable();
    editor.chain().focus().updateAttributes("table", { density }).run();
  };

  const runSetBorders = (borders: "all" | "horizontal" | "none") => {
    focusHoveredTable();
    editor.chain().focus().updateAttributes("table", { borders }).run();
  };

  // Capture the active table's appearance when the menu opens (reading refs
  // during render is not allowed) so the submenu can show the current choice.
  const handleMenuOpenChange = (open: boolean) => {
    if (open) {
      const tbl = hoveredTableRef.current ?? focusedTableRef.current;
      setTableStyle({
        density: tbl?.getAttribute("data-density") ?? "comfortable",
        borders: tbl?.getAttribute("data-borders") ?? "all",
      });
    }
    setMenuOpen(open);
  };

  const startDragAdd = (axis: "row" | "column", event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const table = hoveredTableRef.current ?? focusedTableRef.current;
    if (!table) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const cells = getTableCells(table);
    const rowHeight = table.getBoundingClientRect().height / Math.max(1, cells.length);
    const colWidth = table.getBoundingClientRect().width / Math.max(1, cells[0]?.length ?? 1);

    let currentCount = 0;
    const onMove = (e: MouseEvent) => {
      const delta = axis === "row" ? e.clientY - startY : e.clientX - startX;
      const unit = axis === "row" ? rowHeight : colWidth;
      const count = Math.round(delta / Math.max(16, unit));
      currentCount = count;
      setDragPreview({ axis, count });
    };
    const onUp = () => {
      const count = currentCount;
      if (count > 0) {
        for (let i = 0; i < count; i++) {
          if (axis === "row") editor.chain().focus().addRowAfter().run();
          else editor.chain().focus().addColumnAfter().run();
        }
      } else if (count < 0) {
        const abs = Math.abs(count);
        for (let i = 0; i < abs; i++) {
          const target = hoveredTableRef.current ?? focusedTableRef.current;
          if (!target) break;
          const grid = getTableCells(target);
          if (axis === "row") {
            const lastRow = grid[grid.length - 1] ?? [];
            if (!lastRow.every((c) => isCellEmpty(c))) break;
            focusCell(lastRow[0] ?? null);
            editor.chain().focus().deleteRow().run();
          } else {
            const lastColIdx = (grid[0]?.length ?? 1) - 1;
            const colCells = grid.map((r) => r[lastColIdx]).filter(Boolean) as HTMLTableCellElement[];
            if (!colCells.every((c) => isCellEmpty(c))) break;
            focusCell(colCells[0] ?? null);
            editor.chain().focus().deleteColumn().run();
          }
        }
      }
      setDragPreview(null);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <Tooltip.Provider delayDuration={150}>
      <div
        ref={handlesRootRef}
        onMouseEnter={() => {
          overHandlesRef.current = true;
        }}
        onMouseLeave={() => {
          overHandlesRef.current = false;
          if (!hoveredTableRef.current && !focusedTableRef.current && !menuOpen) {
            setVisible(false);
            setRect(null);
          }
        }}
      >
      <DropdownMenu.Root open={menuOpen} onOpenChange={handleMenuOpenChange}>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                title={t("table.actions")}
                className={`${buttonCls} -translate-x-1/2`}
                style={{
                  top: `${(menuAnchor?.top ?? rect.top - 12)}px`,
                  left: `${(menuAnchor?.left ?? rect.left + rect.width / 2)}px`,
                }}
                onMouseDown={(e) => e.preventDefault()}
              >
                <Ellipsis className="mx-auto h-3.5 w-3.5" />
              </button>
            </DropdownMenu.Trigger>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="top"
              className="z-[60] rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
            >
              {t("table.actions")}
              <Tooltip.Arrow className="fill-popover" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="bottom"
            align="center"
            sideOffset={6}
            className="z-[70] min-w-[170px] rounded-md border border-border bg-popover p-1 shadow-lg"
          >
            <DropdownMenu.Item className={menuItemCls} onSelect={runInsertRowBefore}>
              {t("table.insertRowAbove")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={runInsertRowAfter}>
              {t("table.insertRowBelow")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={runInsertColumnBefore}>
              {t("table.insertColumnLeft")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={runInsertColumnAfter}>
              {t("table.insertColumnRight")}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item className={menuItemCls} onSelect={runDuplicateRow}>
              {t("table.duplicateRow")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={runDuplicateColumn}>
              {t("table.duplicateColumn")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={runClearRow}>
              {t("table.clearRow")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={runClearColumn}>
              {t("table.clearColumn")}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item className={menuItemCls} onSelect={() => runSetRowBackground("var(--secondary)")}>
              {t("table.rowBackground")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={() => runSetColumnBackground("var(--secondary)")}>
              {t("table.columnBackground")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} onSelect={() => runSetRowBackground(null)}>
              {t("table.clearStyle")}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger className={`${menuItemCls} justify-between data-[state=open]:bg-accent`}>
                {t("table.appearance")}
                <span className="ml-2 text-muted-foreground">›</span>
              </DropdownMenu.SubTrigger>
              <DropdownMenu.Portal>
                <DropdownMenu.SubContent
                  sideOffset={2}
                  className="z-[70] min-w-[170px] rounded-md border border-border bg-popover p-1 shadow-lg"
                >
                  <DropdownMenu.Label className="px-2 py-1 text-[0.65rem] font-medium uppercase tracking-wide text-muted-foreground">
                    {t("table.density")}
                  </DropdownMenu.Label>
                  {(["compact", "comfortable", "prose"] as const).map((value) => (
                    <DropdownMenu.Item
                      key={value}
                      className={menuItemCls}
                      onSelect={() => runSetDensity(value)}
                    >
                      <Check
                        className={`mr-1.5 h-3.5 w-3.5 ${tableStyle.density === value ? "opacity-100" : "opacity-0"}`}
                      />
                      {t(`table.density${value[0]!.toUpperCase()}${value.slice(1)}`)}
                    </DropdownMenu.Item>
                  ))}
                  <DropdownMenu.Separator className="my-1 h-px bg-border" />
                  <DropdownMenu.Label className="px-2 py-1 text-[0.65rem] font-medium uppercase tracking-wide text-muted-foreground">
                    {t("table.borders")}
                  </DropdownMenu.Label>
                  {(["all", "horizontal", "none"] as const).map((value) => (
                    <DropdownMenu.Item
                      key={value}
                      className={menuItemCls}
                      onSelect={() => runSetBorders(value)}
                    >
                      <Check
                        className={`mr-1.5 h-3.5 w-3.5 ${tableStyle.borders === value ? "opacity-100" : "opacity-0"}`}
                      />
                      {t(`table.borders${value[0]!.toUpperCase()}${value.slice(1)}`)}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item className={menuItemCls} disabled={!canDeleteRow} onSelect={runDeleteRow}>
              {t("table.deleteRow")}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItemCls} disabled={!canDeleteColumn} onSelect={runDeleteColumn}>
              {t("table.deleteColumn")}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item className={menuItemCls} disabled={!canDeleteTable} onSelect={runDeleteTable}>
              {t("table.deleteTable")}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            title={t("table.addColumn")}
            className={buttonCls}
            style={{
              top: `${rect.top + rect.height / 2 - 12}px`,
              left: `${rect.left + rect.width - 12}px`,
            }}
            onMouseDown={(e) => e.preventDefault()}
            onMouseMove={() => setDragPreview(null)}
            onClick={() => {
              focusHoveredTable();
              editor.chain().focus().addColumnAfter().run();
            }}
            onMouseDownCapture={(e) => startDragAdd("column", e)}
          >
            <Plus className="mx-auto h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="right"
            className="z-[60] rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
          >
            {t("table.addColumn")}
            <Tooltip.Arrow className="fill-popover" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>

      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            title={t("table.addRow")}
            className={buttonCls}
            style={{
              top: `${rect.top + rect.height - 12}px`,
              left: `${rect.left + rect.width / 2 - 12}px`,
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              focusHoveredTable();
              editor.chain().focus().addRowAfter().run();
            }}
            onMouseDownCapture={(e) => startDragAdd("row", e)}
          >
            <Plus className="mx-auto h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="bottom"
            className="z-[60] rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
          >
            {t("table.addRow")}
            <Tooltip.Arrow className="fill-popover" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>

      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            title={t("table.expandBoth")}
            className={buttonCls}
            style={{
              top: `${rect.top + rect.height - 12}px`,
              left: `${rect.left + rect.width - 12}px`,
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              focusHoveredTable();
              editor.chain().focus().addColumnAfter().run();
              editor.chain().focus().addRowAfter().run();
            }}
          >
            <Plus className="mx-auto h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="bottom"
            className="z-[60] rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
          >
            {t("table.expandBoth")}
            <Tooltip.Arrow className="fill-popover" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      {dragPreview && (
        <div
          className="fixed z-[80] rounded-md border border-border bg-popover px-2 py-1 text-[11px] text-popover-foreground shadow-md"
          style={{
            top: `${rect.top - 30}px`,
            left: `${rect.left + rect.width / 2 - 30}px`,
          }}
        >
          {dragPreview.axis === "row" ? t("table.dragRows", { count: dragPreview.count }) : t("table.dragCols", { count: dragPreview.count })}
        </div>
      )}
      </div>
    </Tooltip.Provider>
  );
}
