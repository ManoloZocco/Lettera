import { useEffect, useRef } from "react";
import { useAppStore } from "@/stores/app-store";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import { SettingsSurface } from "./SettingsSurface";

export function SettingsDialog() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const settingsInitialTab = useAppStore((s) => s.settingsInitialTab);
  const setSettingsInitialTab = useAppStore((s) => s.setSettingsInitialTab);
  const constraintsRef = useRef(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // The keyboard counterpart of dragging the dialog aside, kept inside the window.
  const moveBy = (dx: number, dy: number) => {
    const area = (constraintsRef.current as HTMLElement | null)?.getBoundingClientRect();
    const box = dialogRef.current?.getBoundingClientRect();
    if (!area || !box) return;
    const maxX = Math.max(0, (area.width - box.width) / 2);
    const maxY = Math.max(0, (area.height - box.height) / 2);
    x.set(Math.min(maxX, Math.max(-maxX, x.get() + dx)));
    y.set(Math.min(maxY, Math.max(-maxY, y.get() + dy)));
  };

  // Not modal (the window can be dragged aside and the app stays usable), but
  // it still takes focus on open and gives it back on close.
  useEffect(() => {
    if (!settingsOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      dialogRef.current
        ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
        ?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      if (previous?.isConnected) previous.focus();
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      // A menu or popover inside the dialog has already used this Escape.
      if (e.key === "Escape" && !e.defaultPrevented) setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, setSettingsOpen]);

  useEffect(() => {
    if (!settingsOpen) return;
    if (!settingsInitialTab) return;
    setSettingsInitialTab(null);
  }, [settingsInitialTab, settingsOpen, setSettingsInitialTab]);

  const handleClose = () => {
    setSettingsInitialTab(null);
    setSettingsOpen(false);
  };

  return (
    <AnimatePresence>
      {settingsOpen && (
        <div
          ref={constraintsRef}
          className="fixed inset-0 z-(--z-dialog) pointer-events-none flex items-center justify-center"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-labelledby="settings-heading"
            drag
            dragMomentum={false}
            dragConstraints={constraintsRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto relative w-full max-w-2xl h-[560px] bg-background/95 backdrop-blur-xl rounded-xl overflow-hidden flex flex-col"
            style={{
              x,
              y,
              boxShadow: "var(--shadow-deep)",
              border: "1px solid var(--border)",
            }}
          >
            <SettingsSurface
              onClose={handleClose}
              onMove={moveBy}
              initialTab={settingsInitialTab ?? "general"}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
