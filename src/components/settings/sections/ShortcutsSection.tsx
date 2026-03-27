import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { usePlatform } from "@/hooks/usePlatform";
import {
  ACTIONS,
  ACTION_GROUPS,
  resolveKeybindings,
  formatKeyCombo,
  eventToKeyCombo,
  findConflict,
  getAction,
} from "@/lib/keybindings";
import type { ActionId } from "@/lib/keybindings";

export function ShortcutsSection() {
  const { t } = useTranslation();
  const platform = usePlatform();
  const keybindings = useAppStore((s) => s.keybindings);
  const updateKeybinding = useAppStore((s) => s.updateKeybinding);
  const resetKeybinding = useAppStore((s) => s.resetKeybinding);
  const resetAllKeybindings = useAppStore((s) => s.resetAllKeybindings);

  const resolved = useMemo(() => resolveKeybindings(keybindings), [keybindings]);

  // Which action is currently being edited (listening for keypress)
  const [editingAction, setEditingAction] = useState<ActionId | null>(null);
  const [pendingCombo, setPendingCombo] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ActionId | null>(null);

  // Listen for key combo when editing
  useEffect(() => {
    if (!editingAction) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Escape cancels editing
      if (e.key === "Escape") {
        setEditingAction(null);
        setPendingCombo(null);
        setConflict(null);
        return;
      }

      const combo = eventToKeyCombo(e);
      if (!combo) return;

      setPendingCombo(combo);

      // Check for conflicts
      const conflictAction = findConflict(combo, resolved, editingAction);
      setConflict(conflictAction);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [editingAction, resolved]);

  const confirmBinding = useCallback(() => {
    if (!editingAction || !pendingCombo) return;

    // If there's a conflict, swap: assign the old combo of editingAction to the conflicting action
    if (conflict) {
      const oldCombo = resolved[editingAction];
      updateKeybinding(conflict, oldCombo);
    }

    updateKeybinding(editingAction, pendingCombo);
    setEditingAction(null);
    setPendingCombo(null);
    setConflict(null);
  }, [editingAction, pendingCombo, conflict, resolved, updateKeybinding]);

  const cancelEditing = useCallback(() => {
    setEditingAction(null);
    setPendingCombo(null);
    setConflict(null);
  }, []);

  return (
    <div className="space-y-5">
      {ACTION_GROUPS.map(({ id, key }) => {
        const groupActions = ACTIONS.filter((a) => a.groupKey === key);
        if (groupActions.length === 0) return null;

        return (
          <div key={id}>
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              {t(key)}
            </h3>
            <div className="space-y-0.5">
              {groupActions.map((action) => {
                const isEditing = editingAction === action.id;
                const currentCombo = resolved[action.id];
                const isCustom = action.id in keybindings;

                return (
                  <div
                    key={action.id}
                    className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-foreground/5 transition-colors"
                  >
                    <span className="text-xs text-muted-foreground">
                      {t(action.labelKey)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <kbd className="inline-block min-w-[60px] text-center text-[10px] px-2 py-1 rounded border-2 border-primary bg-primary/10 text-primary font-mono animate-pulse">
                            {pendingCombo
                              ? formatKeyCombo(pendingCombo, platform)
                              : t("settings.shortcuts.pressKey")}
                          </kbd>
                          {pendingCombo && (
                            <>
                              {conflict && (
                                <span className="text-[10px] text-orange-500">
                                  {t("settings.shortcuts.swapConflict", { action: conflict ? t(getAction(conflict)?.labelKey ?? "") : "" })}
                                </span>
                              )}
                              <button
                                onClick={confirmBinding}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground hover:bg-primary/80"
                              >
                                {t("common.ok")}
                              </button>
                            </>
                          )}
                          <button
                            onClick={cancelEditing}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-foreground/10 text-muted-foreground hover:bg-foreground/20"
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingAction(action.id);
                              setPendingCombo(null);
                              setConflict(null);
                            }}
                            className="inline-block min-w-[60px] text-center text-[10px] px-2 py-1 rounded border border-border bg-foreground/5 text-muted-foreground/60 font-mono hover:border-primary hover:text-foreground transition-colors cursor-pointer"
                          >
                            {currentCombo
                              ? formatKeyCombo(currentCombo, platform)
                              : "\u2014"}
                          </button>
                          {isCustom && (
                            <button
                              onClick={() => resetKeybinding(action.id)}
                              className="text-[10px] text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                              title={t("settings.shortcuts.resetToDefault", "Reset to default")}
                            >
                              {t("common.reset")}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Reset all */}
      {Object.keys(keybindings).length > 0 && (
        <div className="pt-2 border-t border-border">
          <button
            onClick={resetAllKeybindings}
            className="text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
          >
            {t("settings.shortcuts.resetAll")}
          </button>
        </div>
      )}
    </div>
  );
}
