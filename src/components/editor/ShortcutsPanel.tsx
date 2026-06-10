import { useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { usePlatform } from "@/hooks/usePlatform";
import { ACTIONS, ACTION_GROUPS, resolveKeybindings, formatKeyCombo } from "@/lib/keybindings";
import { X } from "lucide-react";
import FocusTrap from "focus-trap-react";

function Kbd({ children }: { children: string }) {
  const parts = children.split("+");
  return (
    <span className="flex items-center gap-0.5">
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && <span className="text-muted-foreground/20 mx-0.5">+</span>}
          <kbd className="inline-block min-w-[20px] text-center text-[10px] px-1.5 py-0.5 rounded border border-border bg-foreground/5 text-muted-foreground/60 font-mono">
            {part}
          </kbd>
        </span>
      ))}
    </span>
  );
}

export function ShortcutsPanel() {
  const { t } = useTranslation();
  const shortcutsOpen = useAppStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useAppStore((s) => s.setShortcutsOpen);
  const keybindings = useAppStore((s) => s.keybindings);
  const platform = usePlatform();
  const panelRef = useRef<HTMLDivElement>(null);

  const resolved = useMemo(() => resolveKeybindings(keybindings), [keybindings]);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShortcutsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcutsOpen, setShortcutsOpen]);

  return (
    <AnimatePresence>
      {shortcutsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[110] flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={t("settings.shortcuts.title", "Keyboard Shortcuts")}
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setShortcutsOpen(false)}
          />

          {/* Panel */}
          <FocusTrap focusTrapOptions={{ allowOutsideClick: true, escapeDeactivates: false }}>
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-lg max-h-[70vh] bg-background rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
              <h2 className="text-sm font-medium text-foreground">{t("shortcuts.title")}</h2>
              <button
                onClick={() => setShortcutsOpen(false)}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
                aria-label={t("common.close")}
              >
                <X size={16} />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {ACTION_GROUPS.map(({ id, key }) => {
                const groupActions = ACTIONS.filter(
                  (a) => a.groupKey === key && resolved[a.id],
                );
                if (groupActions.length === 0) return null;

                return (
                  <div key={id}>
                    <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                      {t(key)}
                    </h3>
                    <div className="space-y-1">
                      {groupActions.map((action) => (
                        <div
                          key={action.id}
                          className="flex items-center justify-between py-1"
                        >
                          <span className="text-xs text-muted-foreground">
                            {t(action.labelKey)}
                          </span>
                          <Kbd>{formatKeyCombo(resolved[action.id], platform)}</Kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div>
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                  {t("keybindings.group.table")}
                </h3>
                <div className="space-y-1">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted-foreground">
                      {t("keybindings.action.table.deleteRow")}
                    </span>
                    <Kbd>{formatKeyCombo("Mod+Shift+Backspace", platform)}</Kbd>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted-foreground">
                      {t("keybindings.action.table.deleteColumn")}
                    </span>
                    <Kbd>{formatKeyCombo("Mod+Alt+Backspace", platform)}</Kbd>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted-foreground">
                      {t("keybindings.action.table.deleteTable")}
                    </span>
                    <Kbd>{formatKeyCombo("Mod+Shift+Alt+Backspace", platform)}</Kbd>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
          </FocusTrap>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
