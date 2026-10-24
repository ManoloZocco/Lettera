import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableRow } from "@tiptap/extension-table-row";
import { TableMap } from "@tiptap/pm/tables";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Table } from "@/components/editor/extensions/Table";
import { TableCell } from "@/components/editor/extensions/TableCell";
import { TableHeader } from "@/components/editor/extensions/TableHeader";
import { useTableSelectionController } from "./useTableSelectionController";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Controller = ReturnType<typeof useTableSelectionController>;

const THREE_BY_THREE =
  "<table><tbody>" +
  "<tr><th><p>H1</p></th><th><p>H2</p></th><th><p>H3</p></th></tr>" +
  "<tr><td><p>alfa lunga</p></td><td><p>beta</p></td><td><p>gamma</p></td></tr>" +
  "<tr><td><p>x</p></td><td><p>y</p></td><td><p>z</p></td></tr>" +
  "</tbody></table>";

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let editor: Editor | null = null;

/** Hands the hook's latest value to the test after every render. */
function Probe({ editor, onValue }: { editor: Editor; onValue: (value: Controller) => void }) {
  const controller = useTableSelectionController(editor as never, true);
  useEffect(() => {
    onValue(controller);
  });
  return null;
}

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  editor?.destroy();
  root = null;
  container = null;
  editor = null;
});

async function mount(html: string): Promise<{ editor: Editor; controller: () => Controller }> {
  editor = new Editor({
    extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
    content: html,
  });
  let controller: Controller | null = null;
  const ed = editor;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(<Probe editor={ed} onValue={(value) => (controller = value)} />),
  );
  // Put the cursor inside the table, in the first cell.
  editor.commands.setTextSelection(4);
  return { editor, controller: () => controller! };
}

function findTable(doc: PMNode): { node: PMNode; start: number } {
  let found: { node: PMNode; start: number } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === "table") {
      found = { node, start: pos + 1 };
      return false;
    }
    return true;
  });
  if (!found) throw new Error("no table in document");
  return found;
}

/** Text of every cell, row by row, as the user sees it. */
function cellTexts(ed: Editor): string[][] {
  const { node } = findTable(ed.state.doc);
  const rows: string[][] = [];
  node.forEach((row) => {
    const cells: string[] = [];
    row.forEach((cell) => cells.push(cell.textContent));
    rows.push(cells);
  });
  return rows;
}

describe("table area actions", () => {
  it("svuotare una riga lascia vuote tutte le sue celle", async () => {
    const { editor: ed, controller } = await mount(THREE_BY_THREE);
    await act(async () => {
      controller().setRowSelection(1);
      controller().clearCurrentArea();
    });
    expect(cellTexts(ed)).toEqual([
      ["H1", "H2", "H3"],
      ["", "", ""],
      ["x", "y", "z"],
    ]);
  });

  it("incollare una riga mette ogni valore nella sua cella", async () => {
    const { editor: ed, controller } = await mount(THREE_BY_THREE);
    await act(async () => {
      controller().setRowSelection(2);
      controller().pasteMatrixInCurrentArea([["uno uno uno", "due", "tre"]]);
    });
    expect(cellTexts(ed)).toEqual([
      ["H1", "H2", "H3"],
      ["alfa lunga", "beta", "gamma"],
      ["uno uno uno", "due", "tre"],
    ]);
  });

  it("un'area con una cella unita viene scritta una volta sola", async () => {
    const { editor: ed, controller } = await mount(
      "<table><tbody>" +
        '<tr><td colspan="2"><p>unita</p></td></tr>' +
        "<tr><td><p>c</p></td><td><p>d</p></td></tr>" +
        "</tbody></table>",
    );
    const { node, start } = findTable(ed.state.doc);
    const map = TableMap.get(node);
    await act(async () => {
      ed.commands.setCellSelection({
        anchorCell: start + map.positionAt(0, 0, node),
        headCell: start + map.positionAt(1, 1, node),
      });
    });
    await act(async () => {
      controller().pasteMatrixInCurrentArea([
        ["A", "B"],
        ["C", "D"],
      ]);
    });
    expect(cellTexts(ed)).toEqual([["A"], ["C", "D"]]);
  });

  it("svuotare l'area è un solo passo di annullamento", async () => {
    const { editor: ed, controller } = await mount(THREE_BY_THREE);
    await act(async () => {
      controller().setRowSelection(1);
      controller().clearCurrentArea();
    });
    await act(async () => {
      ed.commands.undo();
    });
    expect(cellTexts(ed)).toEqual([
      ["H1", "H2", "H3"],
      ["alfa lunga", "beta", "gamma"],
      ["x", "y", "z"],
    ]);
  });
});
