import { useCallback, useRef } from "react";
import { useAppStore } from "@/stores/app-store";
import { EditorPane } from "./EditorPane";
import { StatusBar } from "./StatusBar";

function PaneDivider({
  orientation,
}: {
  orientation: "vertical" | "horizontal";
}) {
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const containerRef = useRef<HTMLDivElement>(null);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      const target = e.currentTarget as HTMLElement;
      target.setPointerCapture(e.pointerId);

      const container = target.parentElement;
      if (!container) return;

      const onMove = (ev: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        let ratio: number;
        if (orientation === "vertical") {
          // Vertical divider → horizontal split (left/right)
          ratio = (ev.clientX - rect.left) / rect.width;
        } else {
          // Horizontal divider → vertical split (top/bottom)
          ratio = (ev.clientY - rect.top) / rect.height;
        }
        setSplitRatio(ratio);
      };

      const onUp = () => {
        target.releasePointerCapture(e.pointerId);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [orientation, setSplitRatio],
  );

  return (
    <div
      ref={containerRef}
      className={`pane-divider pane-divider-${orientation}`}
      onPointerDown={handlePointerDown}
    />
  );
}

export function SplitContainer() {
  const splitMode = useAppStore((s) => s.splitMode);
  const splitRatio = useAppStore((s) => s.splitRatio);
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const activeEditor = useAppStore((s) => s.editorsByPane[s.activePaneIndex]);
  const cursorPosition = useAppStore((s) => s.paneCursorPositions[s.activePaneIndex]);

  if (splitMode === "none") {
    return (
      <div className="split-shell">
        <EditorPane paneIndex={0} />
        {activeEditor && (
          <StatusBar editor={activeEditor} line={cursorPosition.line} col={cursorPosition.col} paneIndex={activePaneIndex} />
        )}
      </div>
    );
  }

  const isHorizontal = splitMode === "horizontal";

  return (
    <div className="split-shell">
      <div className={`split-container ${isHorizontal ? "split-h" : "split-v"}`}>
        <div className="split-pane" style={{ flex: splitRatio }}>
          <EditorPane paneIndex={0} />
        </div>
        <PaneDivider orientation={isHorizontal ? "vertical" : "horizontal"} />
        <div className="split-pane" style={{ flex: 1 - splitRatio }}>
          <EditorPane paneIndex={1} />
        </div>
      </div>
      {activeEditor && (
        <StatusBar editor={activeEditor} line={cursorPosition.line} col={cursorPosition.col} paneIndex={activePaneIndex} />
      )}
    </div>
  );
}
