import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { EditorPane } from "./EditorPane";
import { StatusBar } from "./StatusBar";
import { CodeStatusBar } from "./CodeStatusBar";

function PaneDivider({
  orientation,
}: {
  orientation: "vertical" | "horizontal";
}) {
  const { t } = useTranslation();
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const splitRatio = useAppStore((s) => s.splitRatio);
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

  // Keyboard route to what dragging does: arrows along the split, Shift for a
  // bigger step, Home for an even split.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const [less, more] = orientation === "vertical" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const step = e.shiftKey ? 0.1 : 0.02;
    if (e.key === less) {
      e.preventDefault();
      setSplitRatio(splitRatio - step);
    } else if (e.key === more) {
      e.preventDefault();
      setSplitRatio(splitRatio + step);
    } else if (e.key === "Home") {
      e.preventDefault();
      setSplitRatio(0.5);
    }
  };

  return (
    <div
      ref={containerRef}
      role="separator"
      aria-orientation={orientation}
      aria-label={t("split.resize")}
      aria-valuenow={Math.round(splitRatio * 100)}
      aria-valuemin={10}
      aria-valuemax={90}
      tabIndex={0}
      className={`pane-divider pane-divider-${orientation}`}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
    />
  );
}

export function SplitContainer() {
  const splitMode = useAppStore((s) => s.splitMode);
  const splitRatio = useAppStore((s) => s.splitRatio);
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const activeEditor = useAppStore((s) => s.editorsByPane[s.activePaneIndex]);
  const isCodeTab = useAppStore((s) => {
    const pane = s.panes[s.activePaneIndex];
    return pane.tabs.find((t) => t.id === pane.activeTabId)?.kind === "code";
  });

  const isSplit = splitMode !== "none";
  const isHorizontal = splitMode === "horizontal";

  return (
    <div className="split-shell">
      <div className={`split-container ${isSplit ? (isHorizontal ? "split-h" : "split-v") : ""}`}>
        <div className="split-pane" style={{ flex: isSplit ? splitRatio : 1 }}>
          <EditorPane paneIndex={0} />
        </div>
        {isSplit && (
          <>
            <PaneDivider orientation={isHorizontal ? "vertical" : "horizontal"} />
            <div className="split-pane" style={{ flex: 1 - splitRatio }}>
              <EditorPane paneIndex={1} />
            </div>
          </>
        )}
      </div>
      {isCodeTab ? (
        <CodeStatusBar paneIndex={activePaneIndex} />
      ) : activeEditor && (
        <StatusBar editor={activeEditor} paneIndex={activePaneIndex} />
      )}
    </div>
  );
}
