import { useState, useCallback, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import {
  isValidTrigger,
  isTriggerUnique,
  generateSnippetId,
  MAX_SNIPPETS,
} from "@/lib/snippets";
import type { Snippet } from "@/lib/snippets";
import { Plus, Pencil, Trash2 } from "lucide-react";

type EditMode = { type: "add" } | { type: "edit"; snippet: Snippet } | null;

export function SnippetsSection() {
  const { t } = useTranslation();
  const snippets = useAppStore((s) => s.snippets);
  const addSnippet = useAppStore((s) => s.addSnippet);
  const updateSnippet = useAppStore((s) => s.updateSnippet);
  const removeSnippet = useAppStore((s) => s.removeSnippet);

  const [editMode, setEditMode] = useState<EditMode>(null);
  const [trigger, setTrigger] = useState("");
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const formId = useId();
  // Whatever opened the form gets focus back when it closes, otherwise the
  // focused button disappears with it and the keyboard starts over.
  const opener = useRef<HTMLElement | null>(null);

  const closeForm = useCallback(() => {
    setEditMode(null);
    setError(null);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus();
    });
  }, []);

  const openAdd = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    if (snippets.length >= MAX_SNIPPETS) {
      setError(t("settings.snippets.maxReached", { count: MAX_SNIPPETS }));
      return;
    }
    setEditMode({ type: "add" });
    setTrigger("");
    setLabel("");
    setContent("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` intentionally excluded, see comment above
  }, [snippets.length]);

  const openEdit = useCallback((snippet: Snippet) => {
    opener.current = document.activeElement as HTMLElement | null;
    setEditMode({ type: "edit", snippet });
    setTrigger(snippet.trigger);
    setLabel(snippet.label);
    setContent(snippet.content);
    setError(null);
  }, []);

  const cancel = closeForm;

  const save = useCallback(() => {
    if (!isValidTrigger(trigger)) {
      setError(t("settings.snippets.triggerInvalid"));
      return;
    }

    const excludeId = editMode?.type === "edit" ? editMode.snippet.id : undefined;
    if (!isTriggerUnique(trigger, snippets, excludeId)) {
      setError(t("settings.snippets.triggerDuplicate"));
      return;
    }

    if (!content.trim()) {
      setError(t("settings.snippets.contentEmpty"));
      return;
    }

    if (editMode?.type === "add") {
      addSnippet({
        id: generateSnippetId(),
        trigger,
        label: label || trigger,
        content,
      });
    } else if (editMode?.type === "edit") {
      updateSnippet(editMode.snippet.id, { trigger, label: label || trigger, content });
    }

    closeForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` intentionally excluded, see comment above
  }, [trigger, label, content, editMode, snippets, addSnippet, updateSnippet, closeForm]);

  const handleDelete = useCallback(
    (id: string) => {
      removeSnippet(id);
      if (editMode?.type === "edit" && editMode.snippet.id === id) {
        setEditMode(null);
      }
      // The deleted row took the focus with it; the add button is what is left.
      requestAnimationFrame(() => document.getElementById(`${formId}-add`)?.focus());
    },
    [removeSnippet, editMode, formId],
  );

  return (
    <div className="space-y-4">
      {/* Description */}
      <p className="text-xs text-muted-foreground leading-relaxed">
        {t("settings.snippets.description")}
      </p>

      {/* Snippet list */}
      {snippets.length === 0 && !editMode && (
        <p role="status" className="text-xs text-muted-foreground text-center py-4">
          {t("settings.snippets.empty")}
        </p>
      )}

      {snippets.map((snippet) => (
        <div
          key={snippet.id}
          className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-foreground/5 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <code className="text-[11px] px-1.5 py-0.5 rounded bg-foreground/5 border border-border text-primary font-mono shrink-0">
              {snippet.trigger}
            </code>
            <span className="text-xs text-muted-foreground truncate">
              {snippet.label}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openEdit(snippet)}
              className="flex h-6 w-6 items-center justify-center rounded-sm hover:bg-foreground/10 text-muted-foreground hover:text-muted-foreground transition-colors"
              aria-label={t("settings.snippets.editLabel", { label: snippet.label })}
            >
              <Pencil aria-hidden="true" size={12} />
            </button>
            <button
              type="button"
              onClick={() => handleDelete(snippet.id)}
              className="flex h-6 w-6 items-center justify-center rounded-sm hover:bg-foreground/10 text-muted-foreground hover:text-destructive transition-colors"
              aria-label={t("settings.snippets.deleteLabel", { label: snippet.label })}
            >
              <Trash2 aria-hidden="true" size={12} />
            </button>
          </div>
        </div>
      ))}

      {/* Add/Edit form */}
      {editMode ? (
        <div
          role="group"
          aria-labelledby={`${formId}-title`}
          className="space-y-3 p-3 rounded-lg border border-border bg-foreground/[0.02]"
        >
          <h4 id={`${formId}-title`} className="text-xs font-medium text-foreground">
            {editMode.type === "add" ? t("settings.snippets.newSnippet") : t("settings.snippets.editSnippet")}
          </h4>

          <div className="space-y-2">
            <div>
              <label htmlFor={`${formId}-trigger`} className="text-[11px] text-muted-foreground block mb-1">
                {t("settings.snippets.trigger")}
              </label>
              <input
                id={`${formId}-trigger`}
                aria-describedby={error ? `${formId}-error` : undefined}
                aria-invalid={error ? true : undefined}
                type="text"
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                placeholder={t("settings.snippets.triggerPlaceholder")}
                className="w-full text-xs px-2 py-1.5 rounded-md border border-control bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
                maxLength={20}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- the form opens on the user's own action
                autoFocus
              />
            </div>

            <div>
              <label htmlFor={`${formId}-label`} className="text-[11px] text-muted-foreground block mb-1">
                {t("settings.snippets.label")}
              </label>
              <input
                id={`${formId}-label`}
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={t("settings.snippets.labelPlaceholder")}
                className="w-full text-xs px-2 py-1.5 rounded-md border border-control bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor={`${formId}-content`} className="text-[11px] text-muted-foreground block mb-1">
                {t("settings.snippets.content")}
              </label>
              <textarea
                id={`${formId}-content`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t("settings.snippets.contentPlaceholder")}
                rows={3}
                className="w-full text-xs px-2 py-1.5 rounded-md border border-control bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary resize-none font-mono"
              />
            </div>
          </div>

          {error && (
            <p id={`${formId}-error`} role="alert" className="text-[11px] text-destructive">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={save}
              className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/80 transition-colors"
            >
              {editMode.type === "add" ? t("common.add") : t("common.save")}
            </button>
            <button
              type="button"
              onClick={cancel}
              className="text-xs px-3 py-1.5 rounded-md bg-foreground/10 text-muted-foreground hover:bg-foreground/20 transition-colors"
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          id={`${formId}-add`}
          onClick={openAdd}
          className="flex h-6 items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus aria-hidden="true" size={14} />
          {t("settings.snippets.addSnippet")}
        </button>
      )}
    </div>
  );
}
