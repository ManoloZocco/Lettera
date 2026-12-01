import { useEffect, useMemo, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { usePlatform } from "@/hooks/usePlatform";
import { ACTIONS, ACTION_GROUPS, resolveKeybindings, formatKeyCombo, eventToKeyCombo } from "@/lib/keybindings";
import type { ActionId } from "@/lib/keybindings";
import { X, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogTitle } from "@/components/ui/Dialog";

function Kbd({ children }: { children: string }) {
  const parts = children.split("+");
  return (
    <span className="flex items-center gap-0.5">
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true" className="text-muted-foreground mx-0.5">+</span>}
          <kbd className="inline-block min-w-[20px] text-center text-caption px-1.5 py-0.5 rounded-sm border border-border bg-foreground/5 text-muted-foreground font-mono">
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
  const updateKeybinding = useAppStore((s) => s.updateKeybinding);
  const resetKeybinding = useAppStore((s) => s.resetKeybinding);
  const platform = usePlatform();

  const [editing, setEditing] = useState<ActionId | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);

  const resolved = useMemo(() => resolveKeybindings(keybindings), [keybindings]);

  const startEditing = useCallback((id: ActionId) => {
    setEditing(id);
    setConflict(null);
  }, []);

  const cancelEditing = useCallback(() => {
    setEditing(null);
    setConflict(null);
  }, []);

  // Capture key while editing
  useEffect(() => {
    if (!editing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") { cancelEditing(); return; }
      const combo = eventToKeyCombo(e);
      if (!combo) return;

      // Check for conflict with another action
      const conflicting = ACTIONS.find((a) => a.id !== editing && resolved[a.id] === combo);
      if (conflicting) {
        setConflict(t(conflicting.labelKey));
        return;
      }
      setConflict(null);
      updateKeybinding(editing, combo);
      setEditing(null);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [editing, resolved, updateKeybinding, cancelEditing, t]);

  return (
    <Dialog
      open={shortcutsOpen}
      onOpenChange={(next) => {
        if (next) return;
        cancelEditing();
        setShortcutsOpen(false);
      }}
      // Escape while recording belongs to the recorder, which cancels the recording only.
      onEscapeKeyDown={(e) => {
        if (editing) e.preventDefault();
      }}
      layer="raised"
      className="flex max-h-[70vh] max-w-lg flex-col"
    >
  {/* Header */}
  <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
    <DialogTitle>{t("shortcuts.title")}</DialogTitle>
    <Button variant="ghost" size="icon" onClick={() => setShortcutsOpen(false)} aria-label={t("common.close")}>
      <X size={16} aria-hidden="true" />
    </Button>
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
          <div className="space-y-0.5">
            {groupActions.map((action) => {
              const isEditing = editing === action.id;
              const isCustom = keybindings[action.id] !== undefined;
              return (
                <div
                  key={action.id}
                  className={`flex items-center justify-between py-1.5 px-2 rounded-md group ${isEditing ? "bg-primary/8 ring-1 ring-primary/30" : "hover:bg-foreground/4"}`}
                >
                  <span className="text-xs text-muted-foreground flex-1">
                    {t(action.labelKey)}
                  </span>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      {conflict ? (
                        <span role="alert" className="text-caption text-destructive truncate max-w-[140px]">
                          {t("shortcuts.conflict", "Conflict: {{name}}", { name: conflict })}
                        </span>
                      ) : (
                        <span role="status" className="text-caption text-primary animate-pulse">
                          {t("settings.shortcuts.pressKey")}
                        </span>
                      )}
                      <button
                        onClick={cancelEditing}
                        className="text-caption px-1.5 py-0.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-foreground/8 transition-colors"
                      >
                        {t("common.cancel", "Cancel")}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEditing(action.id)}
                        className="flex items-center gap-1 rounded-sm px-1 py-0.5 hover:bg-foreground/8 transition-colors"
                        aria-label={`${t(action.labelKey)}: ${formatKeyCombo(resolved[action.id], platform)}. ${t("shortcuts.clickToRebind", "Clicca per cambiare scorciatoia")}`}
                        title={t("shortcuts.clickToRebind", "Clicca per cambiare scorciatoia")}
                      >
                        <Kbd>{formatKeyCombo(resolved[action.id], platform)}</Kbd>
                      </button>
                      {isCustom && (
                        <button
                          onClick={() => resetKeybinding(action.id)}
                          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity p-1.5 rounded-sm hover:bg-foreground/8 text-muted-foreground hover:text-foreground"
                          aria-label={`${t("settings.shortcuts.resetToDefault")}: ${t(action.labelKey)}`}
                          title={t("settings.shortcuts.resetToDefault")}
                        >
                          <RotateCcw size={10} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    })}

    {/* Fixed table shortcuts (not rebindable) */}
    <div>
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
        {t("keybindings.group.table")}
      </h3>
      <div className="space-y-0.5">
        <div className="flex items-center justify-between py-1.5 px-2">
          <span className="text-xs text-muted-foreground">
            {t("keybindings.action.table.deleteRow")}
          </span>
          <Kbd>{formatKeyCombo("Mod+Shift+Backspace", platform)}</Kbd>
        </div>
        <div className="flex items-center justify-between py-1.5 px-2">
          <span className="text-xs text-muted-foreground">
            {t("keybindings.action.table.deleteColumn")}
          </span>
          <Kbd>{formatKeyCombo("Mod+Alt+Backspace", platform)}</Kbd>
        </div>
        <div className="flex items-center justify-between py-1.5 px-2">
          <span className="text-xs text-muted-foreground">
            {t("keybindings.action.table.deleteTable")}
          </span>
          <Kbd>{formatKeyCombo("Mod+Shift+Alt+Backspace", platform)}</Kbd>
        </div>
      </div>
    </div>

    {/* Fixed editor shortcuts (not rebindable) */}
    <div>
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
        {t("keybindings.group.fixedEditor")}
      </h3>
      <div className="space-y-0.5">
        {(
          [
            ["shortcuts.fixed.print", "Mod+P"],
            ["shortcuts.fixed.toolbar", "Alt+F10"],
            ["shortcuts.fixed.moveBlock", "Mod+Alt+Up"],
            ["shortcuts.fixed.cardAdd", "Mod+Shift+Enter"],
            ["shortcuts.fixed.cardMove", "Mod+Shift+Up"],
            ["shortcuts.fixed.cardDelete", "Mod+Backspace"],
            ["shortcuts.fixed.cardUndo", "Mod+Alt+Z"],
            ["shortcuts.fixed.cardCopy", "Mod+Shift+C"],
            ["shortcuts.fixed.editLink", "Mod+Shift+K"],
            ["shortcuts.fixed.openLink", "Mod+Enter"],
            ["shortcuts.fixed.exitBlock", "Mod+Enter"],
            ["shortcuts.fixed.tab", "Tab"],
            ["shortcuts.fixed.leaveText", "Esc, Tab"],
          ] as const
        ).map(([labelKey, combo]) => (
          <div key={labelKey} className="flex items-center justify-between py-1.5 px-2">
            <span className="text-xs text-muted-foreground">{t(labelKey)}</span>
            <Kbd>{formatKeyCombo(combo, platform)}</Kbd>
          </div>
        ))}
      </div>
    </div>
  </div>
    </Dialog>
  );
}
