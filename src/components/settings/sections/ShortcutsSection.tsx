import { useState, useEffect, useCallback, useMemo, useRef } from "react";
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

  // Listen for key combo when editing
  useEffect(() => {
    if (!editingAction) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const bare = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
      const onControl = (e.target as HTMLElement | null)?.closest?.("[data-shortcut-controls]");

      // Tab has to keep moving focus to OK / Cancel, and Enter / Space have to
      // press the button that has it; otherwise the keyboard cannot finish
      // what it started. Neither is a usable shortcut on its own anyway.
      if (bare && e.key === "Tab") return;
      if (bare && onControl && (e.key === "Enter" || e.key === " ")) return;
      if (bare && e.key === "Enter" && pendingCombo) {
        e.preventDefault();
        e.stopPropagation();
        confirmBinding();
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      // Escape cancels editing
      if (e.key === "Escape") {
        cancelEditing();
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
  }, [editingAction, pendingCombo, resolved, confirmBinding, cancelEditing]);

  // Focus follows the editing state: into the capture box when it opens, back
  // to the row's shortcut button when it closes.
  const previousEditing = useRef<ActionId | null>(null);
  useEffect(() => {
    if (editingAction) {
      document.getElementById("shortcut-capture")?.focus();
    } else if (previousEditing.current) {
      document.getElementById(`shortcut-trigger-${previousEditing.current}`)?.focus();
    }
    previousEditing.current = editingAction;
  }, [editingAction]);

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
                        <div data-shortcut-controls className="flex items-center gap-1.5">
                          <kbd
                            id="shortcut-capture"
                            tabIndex={-1}
                            aria-label={`${t(action.labelKey)}: ${t("settings.shortcuts.pressKey")}`}
                            className="inline-block min-w-[60px] text-center text-[11px] px-2 py-1 rounded border-2 border-primary bg-primary/10 text-foreground font-mono motion-safe:animate-pulse"
                          >
                            {pendingCombo
                              ? formatKeyCombo(pendingCombo, platform)
                              : t("settings.shortcuts.pressKey")}
                          </kbd>
                          <span role="status" className="sr-only">
                            {pendingCombo
                              ? `${formatKeyCombo(pendingCombo, platform)}${
                                  conflict
                                    ? `. ${t("settings.shortcuts.swapConflict", { action: t(getAction(conflict)?.labelKey ?? "") })}`
                                    : ""
                                }`
                              : ""}
                          </span>
                          {pendingCombo && (
                            <>
                              {conflict && (
                                <span aria-hidden="true" className="text-[11px] text-destructive">
                                  {t("settings.shortcuts.swapConflict", { action: conflict ? t(getAction(conflict)?.labelKey ?? "") : "" })}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={confirmBinding}
                                className="h-6 text-[11px] px-2 rounded bg-primary text-primary-foreground hover:bg-primary/80"
                              >
                                {t("common.ok")}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={cancelEditing}
                            className="h-6 text-[11px] px-2 rounded bg-foreground/10 text-muted-foreground hover:bg-foreground/20"
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            id={`shortcut-trigger-${action.id}`}
                            aria-label={`${t(action.labelKey)}: ${
                              currentCombo ? formatKeyCombo(currentCombo, platform) : t("settings.shortcuts.unassigned", "Not assigned")
                            }`}
                            onClick={() => {
                              setEditingAction(action.id);
                              setPendingCombo(null);
                              setConflict(null);
                            }}
                            className="inline-block min-w-[60px] text-center text-[11px] px-2 py-1 rounded border border-border bg-foreground/5 text-foreground font-mono hover:border-primary transition-colors cursor-pointer"
                          >
                            {currentCombo
                              ? formatKeyCombo(currentCombo, platform)
                              : "\u2014"}
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => resetKeybinding(action.id)}
                              className="inline-flex h-6 items-center text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
                              aria-label={`${t("common.reset")}: ${t(action.labelKey)}`}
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
            type="button"
            onClick={resetAllKeybindings}
            className="inline-flex h-6 items-center text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
          >
            {t("settings.shortcuts.resetAll")}
          </button>
        </div>
      )}
    </div>
  );
}
