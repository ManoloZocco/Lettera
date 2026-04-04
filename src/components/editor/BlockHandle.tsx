import { useState, useCallback, useEffect, useRef } from "react";
import type { Editor } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import {
  GripVertical,
  Heading1, Heading2, Heading3,
  List, ListOrdered, Quote, Code, Table2,
  CheckSquare, Minus, AlertCircle, Image,
} from "lucide-react";

interface BlockHandleProps {
  editor: Editor;
}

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

/** Node types that should NOT show a block handle (internal/inline nodes). */
const EXCLUDED_NODE_TYPES = new Set([
  "tableRow", "tableCell", "tableHeader",
  "listItem", "taskItem",
  "footnoteRef", "footnoteContent",
  "doc",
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
  node: any; // ProseMirror Node
}

interface DropTarget {
  top: number;       // viewport Y for drop indicator line
  insertPos: number; // ProseMirror position to insert at
}

/**
 * Finds the top-level block node at the given viewport coordinates.
 * Returns null for inline nodes, excluded types, or when outside the editor.
 */
function getTopLevelBlockAt(editor: Editor, clientX: number, clientY: number): BlockInfo | null {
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

/**
 * Executes a ProseMirror transaction to move a top-level block.
 * Handles offset adjustment for the deletion.
 */
function moveBlock(editor: Editor, nodeStart: number, nodeEnd: number, insertPos: number) {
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
  /** Timeout ID for delayed hide when mouse crosses the gap to the handle. */
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Cancel any pending hide. */
  const cancelHide = useCallback(() => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
  }, []);

  /** Hide handle and clear hovered block state. */
  const hideHandle = useCallback(() => {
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
        } catch (_) {}
        break;
      }

      if (i === children.length - 1) {
        try {
          const pmPos = editor.view.posAtDOM(child, 0);
          const $pos = doc.resolve(pmPos);
          const blockEnd = $pos.after(1);
          bestTarget = { top: rect.bottom - 1, insertPos: blockEnd };
        } catch (_) {}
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
      } catch (_) {}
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
    console.log("[BlockHandle] Window mouseup, finalizing drag");
    window.removeEventListener("mousemove", handleWindowMouseMove);
    window.removeEventListener("mouseup", handleWindowMouseUp as EventListener);
    document.body.classList.remove("lettera-dragging-block");

    const drag = draggingRef.current;
    const target = dropTargetRef.current;

    console.log("[BlockHandle] Drag state at mouseup:", { drag, target });

    if (drag && target) {
      const isNoop =
        target.insertPos === drag.nodeStart ||
        target.insertPos === drag.nodeEnd;
      if (!isNoop) {
        console.log(`[BlockHandle] Moving block from ${drag.nodeStart} (end ${drag.nodeEnd}) to ${target.insertPos}`);
        moveBlock(editor, drag.nodeStart, drag.nodeEnd, target.insertPos);
      } else {
        console.log("[BlockHandle] Dropping in the same place, noop.");
      }
    }

    draggingRef.current = null;
    setDropTarget(null);
    setGhostStyle(null);
  }, [editor, handleWindowMouseMove]);

  /** Called when the user presses mousedown on the grip icon. */
  const handleGripMouseDown = useCallback((e: React.MouseEvent) => {
    console.log("[BlockHandle] Grip mousedown triggered");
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

    console.log(`[BlockHandle] Drag started for block at PM pos: ${nodeStart}, size: ${node.nodeSize}`);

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

  /** Mousemove handler on the scroll container — detects hovered block.
   *  We listen on the scroll container (full-width) rather than just the
   *  narrow ProseMirror DOM so the handle stays visible while the mouse
   *  is in the left margin area where the handle lives.
   */
  useEffect(() => {
    const dom = editor.view.dom;
    // Walk up to the scroll container: ProseMirror → EditorContent → mx-auto → overflow-y-auto
    const scrollContainer = dom.closest(".overflow-y-auto") ?? dom.parentElement?.parentElement?.parentElement ?? dom;

    let rafId: number | null = null;

    const onMouseMove = (e: MouseEvent) => {
      if (draggingRef.current) return;
      cancelHide();

      // Debounce via rAF to prevent rapid flickering from continuous computation
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const editorRect = dom.getBoundingClientRect();
        // Allow a slightly wider grab margin (e.g. 80px left)
        const leftBound = editorRect.left - 80;
        const rightBound = editorRect.right;
        
        // If entirely outside horizontal zone, don't show
        if (e.clientX < leftBound || e.clientX > rightBound) {
          hideHandle();
          return;
        }

        // Clamp X to Editor's internal rect so posAtCoords detects the block
        const clampedX = Math.max(editorRect.left + 10, Math.min(e.clientX, editorRect.right - 10));

        const block = getTopLevelBlockAt(editor, clampedX, e.clientY);
        if (!block) {
          hideHandle();
          return;
        }

        // Check if the handle wants to move. Compare Y position to avoid needless updates.
        const rect = block.dom.getBoundingClientRect();
        const topPos = rect.top + rect.height / 2 - 11;
        const leftPos = editorRect.left - 52;
        
        // Only set state if block actually changed, avoiding react render loop flicker
        if (hoveredBlockRef.current?.pmPos === block.pmPos) {
           return; 
        }

        console.log(`[BlockHandle] Detected new block hover at Y:${rect.top}`);
        setHoveredBlock(block);
        hoveredBlockRef.current = block;
        setHandlePos({ top: topPos, left: leftPos });
        
        // Ensure handle hide is cancelled right after state setting
        cancelHide();
      });
    };

    const onMouseLeave = () => {
      if (draggingRef.current) return;
      // Delay hiding so user can cross small gaps
      cancelHide();
      hideTimeoutRef.current = setTimeout(() => {
        hideTimeoutRef.current = null;
        hideHandle();
      }, 200);
    };

    (scrollContainer as HTMLElement).addEventListener("mousemove", onMouseMove as EventListener);
    (scrollContainer as HTMLElement).addEventListener("mouseleave", onMouseLeave as EventListener);
    return () => {
      (scrollContainer as HTMLElement).removeEventListener("mousemove", onMouseMove as EventListener);
      (scrollContainer as HTMLElement).removeEventListener("mouseleave", onMouseLeave as EventListener);
      cancelHide();
    };
  }, [editor, cancelHide, hideHandle]);

  // Derive block meta for the label/icon
  const nodeType = hoveredBlock?.node.type.name ?? "paragraph";
  const nodeAttrs = (hoveredBlock?.node.attrs ?? {}) as Record<string, unknown>;
  const { label, Icon } = getBlockMeta(nodeType, nodeAttrs);

  // Compute editor rect for drop line/ghost width (fallback)
  const editorRect = editor.view.dom.getBoundingClientRect();

  return (
    <>
      {/* Block handle — type icon + grip */}
      {handlePos && !draggingRef.current && (
        <div
          style={{
            position: "fixed",
            top: handlePos.top - 6, // adjust for padding
            left: handlePos.left,
            display: "flex",
            alignItems: "center",
            padding: 6, // expand the reactive area to prevent flickering
            gap: 2,
            zIndex: 40,
            pointerEvents: "auto",
            cursor: "grab",
          }}
          className="block-handle-container"
          onMouseEnter={() => { cancelHide(); }}
          onMouseLeave={() => {
            // Hide immediately when leaving the expanded handle zone
            if (!draggingRef.current) {
              hideHandle();
            }
          }}
        >
          {/* Block type label */}
          <div
            className="flex items-center justify-center rounded text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors cursor-default"
            style={{ width: 22, height: 22, fontSize: 13, fontWeight: 600 }}
            title={nodeType}
          >
            {Icon ? <Icon size={16} /> : <span style={{ fontSize: 13 }}>{label}</span>}
          </div>

          {/* Drag grip */}
          <div
            className="flex items-center justify-center rounded cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground/60 hover:bg-foreground/5 transition-colors select-none"
            style={{ width: 26, height: 26 }} // larger hit area
            title="Trascina per riordinare"
            onMouseDown={handleGripMouseDown}
          >
            <GripVertical size={18} />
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
            background: "hsl(var(--muted))",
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
