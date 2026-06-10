import { useEffect, useRef } from "react";
import { useAppStore } from "@/stores/app-store";
import { AnimatePresence, motion } from "framer-motion";
import { SettingsSurface } from "./SettingsSurface";

export function SettingsDialog() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const settingsInitialTab = useAppStore((s) => s.settingsInitialTab);
  const setSettingsInitialTab = useAppStore((s) => s.setSettingsInitialTab);
  const constraintsRef = useRef(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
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
          className="fixed inset-0 z-[110] pointer-events-none flex items-center justify-center"
        >
          <motion.div
            drag
            dragMomentum={false}
            dragConstraints={constraintsRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto relative w-full max-w-2xl h-[560px] bg-background/95 backdrop-blur-xl rounded-xl overflow-hidden flex flex-col"
            style={{
              x: 0,
              y: 0,
              boxShadow: "var(--shadow-deep)",
              border: "1px solid var(--border)",
            }}
          >
            <SettingsSurface
              onClose={handleClose}
              initialTab={settingsInitialTab ?? "appearance"}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
