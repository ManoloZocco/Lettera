import { useState, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import {
  GripVertical,
  Heading1, Heading2, Heading3,
  List, ListOrdered, Quote, Code, Table2,
  CheckSquare, Minus, AlertCircle, Image,
} from "lucide-react";
import { TurnIntoMenu } from "./TurnIntoMenu";
import { getBlockTypeFromNode } from "@/lib/turn-into";
import { cn } from "@/lib/utils";

interface BlockHandleProps {
  editor: Editor;
}

// Handle widget dimensions (type icon button + drag grip), used both to size
// the widget and to compute how far into the left gutter it must sit so it
// doesn't overlap the editable column.
const HANDLE_ICON_SIZE = 28;
const HANDLE_GRIP_SIZE = 26;
const HANDLE_GAP = 2;
const HANDLE_PADDING = 6;
const HANDLE_WIDTH = HANDLE_ICON_SIZE + HANDLE_GRIP_SIZE + HANDLE_GAP + HANDLE_PADDING * 2;
// Rendered height of the widget box (tallest child + padding), used to centre
// it on the cursor and to keep it inside the hovered block's bounds.
const HANDLE_BOX_HEIGHT = HANDLE_ICON_SIZE + HANDLE_PADDING * 2;
// The widget is rendered 8px above `handlePos.top` (see `top: handlePos.top - 8`
// below), so positioning code works in box coordinates and adds this back.
const HANDLE_TOP_SHIFT = 8;
// How far the widget may stick out past the block's top/bottom edge.
const HANDLE_VERTICAL_SLACK = 4;
// The widget is additionally shifted left by 4px (see `left: handlePos.left - 4`
// below) to keep the grip aligned with its previous position.
const HANDLE_LEFT_SHIFT = 4;
// Breathing room between the grip and the first character of the block.
const HANDLE_MARGIN = 12;
// Total gutter the widget needs on the left of the editable column. The editor
// content box reserves at least this much via `--editor-gutter`
// (`.editor-content-box` in globals.css) — keep the two in sync.
const HANDLE_GUTTER_OFFSET = HANDLE_WIDTH + HANDLE_LEFT_SHIFT + HANDLE_MARGIN;

/** Maps a ProseMirror node type name (+ attrs) to a label/icon. */
function getBlockMeta(nodeType: string, attrs: Record<string, unknown>): {
  label: string;
  Icon: React.ElementType | null;
} {
  switch (nodeType) {
    case "paragraph":      return { label: "¶", Icon: null };
    case "heading": {
      const level = (attrs.level as number) ?? 1;
      const icons = [Heading1, Heading2, Heading3];
      return { label: `H${level}`, Icon: icons[level - 1] ?? Heading1 };
    }
    case "bulletList":     return { label: "", Icon: List };
    case "orderedList":    return { label: "", Icon: ListOrdered };
    case "taskList":       return { label: "", Icon: CheckSquare };
    case "blockquote":     return { label: "", Icon: Quote };
    case "codeBlock":      return { label: "", Icon: Code };
    case "table":          return { label: "", Icon: Table2 };
    case "horizontalRule": return { label: "", Icon: Minus };
    case "mathBlock":      return { label: "∑", Icon: null };
    case "callout":        return { label: "", Icon: AlertCircle };
    case "image":          return { label: "", Icon: Image };
    default:               return { label: "·", Icon: null };
  }
}

/** Node types that should NOT show a block handle (internal/inline nodes,
 * atom nodes without editable content, and pure separators). */
const EXCLUDED_NODE_TYPES = new Set([
  "tableRow", "tableCell", "tableHeader",
  "listItem", "taskItem",
  "footnoteRef", "footnoteContent",
  "doc",
  "horizontalRule", // atom separator — handle would just float in dead space
]);

interface BlockInfo {
  pmPos: number;
  node: Node;
  dom: HTMLElement;
}

interface HandlePos {
  top: number;
  left: number;
}

interface DraggingState {
  pmPos: number;
  blockHeight: number;
  nodeStart: number;
  nodeEnd: number;
  node: Node;
}

interface DropTarget {
  top: number;       // viewport Y for drop indicator line
  insertPos: number; // ProseMirror position to insert at
}

function isEditorViewReady(editor: Editor | null | undefined): boolean {
  try {
    return !!(editor && !editor.isDestroyed && editor.view && editor.view.dom);
  } catch {
    return false;
  }
}

/**
 * Finds the top-level block node at the given viewport coordinates.
 * Returns null for inline nodes, excluded types, or when outside the editor.
 */
function getTopLevelBlockAt(editor: Editor, clientX: number, clientY: number): BlockInfo | null {
  if (!isEditorViewReady(editor)) return null;
  const posInfo = editor.view.posAtCoords({ left: clientX, top: clientY });
  if (!posInfo) return null;

  const { doc } = editor.state;
  const $pos = doc.resolve(posInfo.pos);

  // Walk up to depth 1 (direct child of doc)
  if ($pos.depth === 0) return null;

  const node = $pos.node(1);
  if (!node) return null;
  if (EXCLUDED_NODE_TYPES.has(node.type.name)) return null;

  const pmPos = $pos.before(1);
  const dom = editor.view.nodeDOM(pmPos);
  if (!dom || (dom as HTMLElement).nodeType !== 1) return null;

  return { pmPos, node, dom: dom as HTMLElement };
}

function moveBlock(editor: Editor, nodeStart: number, nodeEnd: number, insertPos: number) {
  if (!isEditorViewReady(editor)) return;
  const { state } = editor.view;
  const { doc, tr } = state;
  const nodeSize = nodeEnd - nodeStart;

  // Adjust insertPos for the upcoming deletion
  let adjusted = insertPos;
  if (adjusted > nodeEnd) adjusted -= nodeSize;
  if (adjusted < 0) adjusted = 0;

  const slice = doc.slice(nodeStart, nodeEnd);
  tr.delete(nodeStart, nodeEnd);
  tr.insert(adjusted, slice.content);
  editor.view.dispatch(tr);
}

export function BlockHandle({ editor }: BlockHandleProps) {
  const { t } = useTranslation();
  const [announcement, setAnnouncement] = useState("");
  const [handlePos, setHandlePos] = useState<HandlePos | null>(null);
  const [hoveredBlock, setHoveredBlock] = useState<BlockInfo | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [ghostStyle, setGhostStyle] = useState<{
    top: number; height: number; width: number; left: number;
  } | null>(null);

  // Keep mutable refs for event handlers that close over state
  const draggingRef = useRef<DraggingState | null>(null);
  const hoveredBlockRef = useRef<BlockInfo | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const menuOpenRef = useRef(false);

  /** Hide handle and clear hovered block state. */
  const hideHandle = useCallback(() => {
    // Don't hide while the Turn-into menu is open — the user is interacting
    // with the popover and the handle must stay anchored to the locked block.
    if (menuOpenRef.current) return;
    setHandlePos(null);
    setHoveredBlock(null);
    hoveredBlockRef.current = null;
  }, []);

  // Keep hoveredBlockRef in sync with state
  useEffect(() => {
    hoveredBlockRef.current = hoveredBlock;
  }, [hoveredBlock]);

  // Keep dropTargetRef in sync with state
  useEffect(() => {
    dropTargetRef.current = dropTarget;
  }, [dropTarget]);

  /** Computes the drop target based on cursor Y position. */
  const computeDropTarget = useCallback((clientY: number) => {
    if (!editor) return;

    const { doc } = editor.state;
    const editorDom = editor.view.dom;

    // Collect all top-level block DOM nodes
    const children: HTMLElement[] = [];
    editorDom.childNodes.forEach((n) => {
      if (n.nodeType === 1) children.push(n as HTMLElement);
    });

    if (children.length === 0) return;

    let bestTarget: DropTarget | null = null;

    for (let i = 0; i < children.length; i++) {
      const child = children[i]!;
      const rect = child.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;

      if (clientY <= midY) {
        try {
          const pmPos = editor.view.posAtDOM(child, 0);
          const $pos = doc.resolve(pmPos);
          const blockStart = $pos.before(1);
          bestTarget = { top: rect.top - 1, insertPos: blockStart };
        } catch {
          /* ignored: posAtDOM may throw for non-resolvable DOM nodes */
        }
        break;
      }

      if (i === children.length - 1) {
        try {
          const pmPos = editor.view.posAtDOM(child, 0);
          const $pos = doc.resolve(pmPos);
          const blockEnd = $pos.after(1);
          bestTarget = { top: rect.bottom - 1, insertPos: blockEnd };
        } catch {
          /* ignored: posAtDOM may throw for non-resolvable DOM nodes */
        }
      }
    }

    if (!bestTarget) {
      const firstChild = children[0]!;
      const firstRect = firstChild.getBoundingClientRect();
      try {
        const pmPos = editor.view.posAtDOM(firstChild, 0);
        const $pos = doc.resolve(pmPos);
        const blockStart = $pos.before(1);
        bestTarget = { top: firstRect.top - 1, insertPos: blockStart };
      } catch {
        /* ignored: posAtDOM may throw for non-resolvable DOM nodes */
      }
    }

    if (bestTarget) {
      setDropTarget(bestTarget);
      dropTargetRef.current = bestTarget;
    }
  }, [editor]);

  /** Window mousemove handler — only active during drag. */
  const handleWindowMouseMove = useCallback((e: MouseEvent) => {
    computeDropTarget(e.clientY);
    // Update ghost Y
    if (draggingRef.current) {
      const editorRect = editor.view.dom.getBoundingClientRect();
      setGhostStyle(prev => prev ? {
        ...prev,
        top: e.clientY - draggingRef.current!.blockHeight / 2,
        left: editorRect.left,
        width: editorRect.width,
      } : null);
    }
  }, [editor, computeDropTarget]);

  /** Window mouseup handler — finalize drag. */
  const handleWindowMouseUp = useCallback(() => {
    window.removeEventListener("mousemove", handleWindowMouseMove);
    // eslint-disable-next-line react-hooks/immutability -- listener self-removes after drag
    window.removeEventListener("mouseup", handleWindowMouseUp as EventListener);
    document.body.classList.remove("lettera-dragging-block");

    const drag = draggingRef.current;
    const target = dropTargetRef.current;

    if (drag && target) {
      const isNoop =
        target.insertPos === drag.nodeStart ||
        target.insertPos === drag.nodeEnd;
      if (!isNoop) {
        moveBlock(editor, drag.nodeStart, drag.nodeEnd, target.insertPos);
      }
    }

    draggingRef.current = null;
    setDropTarget(null);
    setGhostStyle(null);
  }, [editor, handleWindowMouseMove]);

  /** Called when the user presses mousedown on the grip icon. */
  const handleGripMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const block = hoveredBlockRef.current;
    if (!block) return;

    const rect = block.dom.getBoundingClientRect();
    const editorRect = editor.view.dom.getBoundingClientRect();

    // block.pmPos from getTopLevelBlockAt is ALREADY the position BEFORE the node (nodeStart).
    // And block.node is the actual ProseMirror node.
    const nodeStart = block.pmPos;
    const node = block.node;
    const nodeEnd = nodeStart + node.nodeSize;

    draggingRef.current = {
      pmPos: nodeStart, // Keep existing variable name for less ripples
      blockHeight: rect.height,
      nodeStart,
      nodeEnd,
      node, // Store it to use in moveBlock
    };

    setGhostStyle({
      top: e.clientY - rect.height / 2,
      left: editorRect.left,
      width: editorRect.width,
      height: rect.height,
    });

    setHandlePos(null); // hide handle while dragging

    document.body.classList.add("lettera-dragging-block");
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp as EventListener);
  }, [editor, handleWindowMouseMove, handleWindowMouseUp]);

  /**
   * Window mousemove handler — detects hovered block using global coordinates.
   * We use window instead of scrollContainer so the handle itself (which has pointer-events: auto)
   * doesn't steal the hover and cause flickering when moving the mouse over it.
   *
   * A scroll listener reuses the same logic at the last mouse position so the
   * handle stays in sync while the user pans the page (two-finger trackpad
   * scroll without moving the cursor) — without it, the label only refreshed
   * when scrolling stopped and the next mousemove fired.
   */
  useEffect(() => {
    if (!editor || !isEditorViewReady(editor)) return;
    const dom = editor.view.dom;
    // In split view we must scope the hover zone to THIS pane, otherwise both
    // panes' BlockHandles react to the same mousemove and the inactive pane
    // shows its handle at the divider (because ±80px around its editor
    // overlaps with the neighbouring pane).
    const paneContainer = dom.closest(".editor-pane") as HTMLElement | null;
    let rafId: number | null = null;
    let lastClientX: number | null = null;
    let lastClientY: number | null = null;

    const evaluateAt = (clientX: number, clientY: number) => {
      if (draggingRef.current) return;
      // Pin the handle to the current block while the Turn-into menu is open.
      // Without this guard, moving the cursor toward the dropdown items causes
      // the hover detector to retarget a block below, dragging the menu with it.
      if (menuOpenRef.current) return;

      // Hard gate: mouse must be inside this pane (no cross-pane bleed in split view).
      if (paneContainer) {
        const paneRect = paneContainer.getBoundingClientRect();
        if (
          clientX < paneRect.left ||
          clientX > paneRect.right ||
          clientY < paneRect.top ||
          clientY > paneRect.bottom
        ) {
          hideHandle();
          return;
        }
      }

      const editorRect = dom.getBoundingClientRect();

      // Define the valid hover zone: horizontally from the handle area to the right margin,
      // and vertically within the editor's visible area.
      const leftBound = editorRect.left - 80;
      const rightBound = editorRect.right + 20;
      const topBound = editorRect.top - 20;
      const bottomBound = editorRect.bottom + 20;

      // If mouse is outside the editor area, hide handle immediately.
      if (
        clientX < leftBound ||
        clientX > rightBound ||
        clientY < topBound ||
        clientY > bottomBound
      ) {
        hideHandle();
        return;
      }

      // Clamp X to Editor's internal rect so posAtCoords detects the current block line
      const clampedX = Math.max(editorRect.left + 10, Math.min(clientX, editorRect.right - 10));

      const block = getTopLevelBlockAt(editor, clampedX, clientY);
      if (!block) {
        hideHandle();
        return;
      }

      const rect = block.dom.getBoundingClientRect();
      // Skip blocks that are visually negligible (collapsed, off-screen, or
      // zero-height containers) — landing the handle on them produces
      // misleading positions.
      if (rect.height < 4) return;

      // Vertical: track the cursor so the widget is already under the pointer
      // when the user moves left to grab it — no vertical aiming. It stays
      // clamped inside the hovered block (plus a few px of slack) so it never
      // drifts over a neighbouring block and lies about what it would drag.
      // Blocks shorter than the widget can't contain it, so those centre it.
      const minTop = rect.top - HANDLE_VERTICAL_SLACK;
      const maxTop = rect.bottom + HANDLE_VERTICAL_SLACK - HANDLE_BOX_HEIGHT;
      const boxTop = maxTop < minTop
        ? (rect.top + rect.bottom) / 2 - HANDLE_BOX_HEIGHT / 2
        : Math.min(Math.max(clientY - HANDLE_BOX_HEIGHT / 2, minTop), maxTop);
      const topPos = boxTop + HANDLE_TOP_SHIFT;
      // Horizontal: position the handle in the left gutter so the whole widget
      // sits clear of the editable column instead of overlapping the first
      // character. In split view with a wide editor the gutter can be
      // narrower, so clamp it inside the pane.
      let leftPos = editorRect.left - HANDLE_GUTTER_OFFSET;
      if (paneContainer) {
        const paneRect = paneContainer.getBoundingClientRect();
        if (leftPos < paneRect.left + 6) leftPos = paneRect.left + 6;
      }

      // Skip state update if we're still over the same block AND the same
      // node identity. Just comparing pmPos misses the case where a
      // conversion mutated the block in place: the handle would keep the
      // stale type label.
      const prev = hoveredBlockRef.current;
      if (
        prev &&
        prev.pmPos === block.pmPos &&
        prev.node.type === block.node.type &&
        prev.node.attrs === block.node.attrs
      ) {
        // Block identity unchanged — but scroll may have moved the rect, so
        // refresh handle position anyway.
        setHandlePos({ top: topPos, left: leftPos });
        return;
      }

      setHoveredBlock(block);
      hoveredBlockRef.current = block;
      setHandlePos({ top: topPos, left: leftPos });
    };

    const schedule = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (lastClientX !== null && lastClientY !== null) {
          evaluateAt(lastClientX, lastClientY);
        }
      });
    };

    const onMouseMove = (e: MouseEvent) => {
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      schedule();
    };

    // Listen with capture + passive so we catch scrolls from any nested
    // scroll container (the editor canvas, the page, etc.) without missing
    // events on macOS trackpad inertial scrolling.
    const onScroll = () => {
      if (lastClientX === null || lastClientY === null) return;
      schedule();
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("scroll", onScroll, { capture: true });
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [editor, hideHandle]);

  // Keyboard route to what the grip does with the mouse: Mod+Alt+Up/Down moves
  // the block that holds the cursor one place, and says where it landed.
  useEffect(() => {
    if (!editor || !isEditorViewReady(editor)) return;
    const dom = editor.view.dom;
    const onKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const isMod = isMac ? e.metaKey : e.ctrlKey;
      if (!isMod || !e.altKey || e.shiftKey) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      const { doc, selection } = editor.state;
      const $from = selection.$from;
      if ($from.depth === 0) return;
      e.preventDefault();
      e.stopPropagation();

      const index = $from.index(0);
      const nodeStart = $from.before(1);
      const nodeEnd = $from.after(1);
      const down = e.key === "ArrowDown";
      const neighborIndex = index + (down ? 1 : -1);
      if (neighborIndex < 0 || neighborIndex >= doc.childCount) {
        setAnnouncement(t("blockHandle.cannotMove"));
        return;
      }
      const neighbor = doc.child(neighborIndex);
      const insertPos = down ? nodeEnd + neighbor.nodeSize : nodeStart - neighbor.nodeSize;
      moveBlock(editor, nodeStart, nodeEnd, insertPos);

      // The block now starts where the neighbor's edge was.
      const newStart = down ? nodeStart + neighbor.nodeSize : nodeStart - neighbor.nodeSize;
      editor.chain().focus().setTextSelection(Math.min(newStart + 1, editor.state.doc.content.size)).run();
      setAnnouncement(
        t("blockHandle.moved", { position: neighborIndex + 1, total: doc.childCount }),
      );
    };
    dom.addEventListener("keydown", onKeyDown, true);
    return () => dom.removeEventListener("keydown", onKeyDown, true);
  }, [editor, t]);

  if (!isEditorViewReady(editor)) return null;

  // Derive block meta for the label/icon
  const nodeType = hoveredBlock?.node.type.name ?? "paragraph";
  const nodeAttrs = (hoveredBlock?.node.attrs ?? {}) as Record<string, unknown>;
  const { label, Icon } = getBlockMeta(nodeType, nodeAttrs);

  // Compute editor rect for drop line/ghost width (fallback)
  const editorRect = editor.view.dom.getBoundingClientRect();

  return (
    <>
      <div role="status" className="sr-only">{announcement}</div>
      {/* Block handle — type icon (Turn-into trigger) + grip */}
      {handlePos && !draggingRef.current && (
        <div
          style={{
            position: "fixed",
            top: handlePos.top - 8, // adjust for padding (label is taller now)
            left: handlePos.left - HANDLE_LEFT_SHIFT,
            display: "flex",
            alignItems: "center",
            padding: HANDLE_PADDING, // expand the reactive area to prevent flickering
            gap: HANDLE_GAP,
            zIndex: 40,
            pointerEvents: "auto",
            // Smooths the cursor tracking: without it every micro-movement of
            // the mouse snaps the widget and it reads as jittery.
            transition: "top 80ms ease-out",
          }}
          className="block-handle-container"
        >
          {/* Block type label — opens Turn into menu */}
          <TurnIntoMenu
            editor={editor}
            side="bottom"
            align="start"
            currentBlockType={
              hoveredBlock ? getBlockTypeFromNode(hoveredBlock.node) : undefined
            }
            targetRange={
              hoveredBlock
                ? {
                    from: hoveredBlock.pmPos + 1,
                    to: hoveredBlock.pmPos + hoveredBlock.node.nodeSize - 1,
                  }
                : undefined
            }
            onOpenChange={(open) => {
              menuOpenRef.current = open;
            }}
            onConverted={() => {
              // After conversion, refresh the hovered block label by re-resolving
              // at the same position — the underlying node changed type.
              const block = hoveredBlockRef.current;
              if (!block) return;
              try {
                const $pos = editor.state.doc.resolve(block.pmPos + 1);
                const refreshed = $pos.node(1);
                if (refreshed) {
                  const next = { ...block, node: refreshed };
                  setHoveredBlock(next);
                  hoveredBlockRef.current = next;
                }
              } catch { /* ignore: doc may have changed structurally */ }
            }}
            trigger={
              <button
                type="button"
                aria-label={t("turnInto.label", "Turn into")}
                title={t("turnInto.label", "Turn into")}
                className={cn(
                  "flex items-center justify-center rounded-sm transition-colors cursor-pointer select-none",
                  "text-muted-foreground hover:text-foreground hover:bg-foreground/5",
                  "data-[state=open]:text-foreground data-[state=open]:bg-foreground/8",
                )}
                style={{ width: HANDLE_ICON_SIZE, height: HANDLE_ICON_SIZE, fontSize: 13, fontWeight: 600 }}
              >
                {Icon ? <Icon size={16} /> : <span style={{ fontSize: 13 }}>{label}</span>}
              </button>
            }
          />

          {/* Drag grip */}
          <div
            className="flex items-center justify-center rounded-sm cursor-grab active:cursor-grabbing text-muted-foreground hover:text-muted-foreground hover:bg-foreground/4 transition-colors select-none"
            style={{ width: HANDLE_GRIP_SIZE, height: HANDLE_GRIP_SIZE }} // larger hit area
            title={t("blockHandle.dragTitle")}
            aria-hidden="true"
            onMouseDown={handleGripMouseDown}
          >
            <GripVertical size={14} aria-hidden="true" />
          </div>
        </div>
      )}

      {/* Drop indicator line */}
      {dropTarget && (
        <div
          style={{
            position: "fixed",
            top: dropTarget.top,
            left: editorRect.left,
            width: editorRect.width,
            height: 3, // slightly thicker line
            background: "var(--primary)", // strictly valid CSS across all themes
            boxShadow: "0 0 0 1px var(--background)", // small border to stand out against text
            borderRadius: 2,
            pointerEvents: "none",
            zIndex: 50,
            transition: "top 60ms ease",
          }}
        />
      )}

      {/* Ghost preview while dragging */}
      {ghostStyle && (
        <div
          style={{
            position: "fixed",
            top: ghostStyle.top,
            left: ghostStyle.left,
            width: ghostStyle.width,
            height: ghostStyle.height,
            background: "var(--muted)",
            opacity: 0.5,
            borderRadius: 4,
            pointerEvents: "none",
            zIndex: 45,
          }}
        />
      )}
    </>
  );
}
