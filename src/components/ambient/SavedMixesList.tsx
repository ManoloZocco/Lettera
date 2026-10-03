import { useId, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Bookmark, Pencil, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAppStore } from "@/stores/app-store";
import type { SavedAmbientMix } from "@/lib/ambient-mix";

/**
 * The saved mixes, managed in Settings: recall, rename (also with F2) and
 * delete. Deleting asks nothing but offers Undo, as moving a file does.
 */
export function SavedMixesList() {
  const { t } = useTranslation();
  const mixes = useAppStore((s) => s.settings.ambientMixes);
  const applyMix = useAppStore((s) => s.applyAmbientMix);
  const [renaming, setRenaming] = useState<string | null>(null);

  const remove = (mix: SavedAmbientMix) => {
    const removed = useAppStore.getState().deleteAmbientMix(mix.id);
    if (!removed) return;
    toast(t("ambient.mixDeleted", { name: mix.name }), {
      action: {
        label: t("common.undo"),
        onClick: () => useAppStore.getState().restoreAmbientMix(removed.mix, removed.index),
      },
      duration: 10000,
    });
  };

  if (mixes.length === 0) {
    return <p className="text-caption text-muted-foreground">{t("ambient.noSavedMixes")}</p>;
  }

  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      {mixes.map((mix) => (
        <li
          key={mix.id}
          data-mix-name={mix.name}
          onKeyDown={(e) => {
            if (e.key === "F2" && renaming !== mix.id) {
              e.preventDefault();
              setRenaming(mix.id);
            }
          }}
          className="flex items-center gap-2 px-3 py-2"
        >
          <Bookmark size={13} aria-hidden="true" className="shrink-0 text-muted-foreground" />
          {renaming === mix.id ? (
            <RenameField mix={mix} onDone={() => setRenaming(null)} />
          ) : (
            <>
              <span className="min-w-0 flex-1 truncate text-xs text-foreground">{mix.name}</span>
              <Button variant="ghost" size="sm" onClick={() => applyMix(mix.id)}>
                <Play size={12} aria-hidden="true" />
                {t("ambient.recall")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setRenaming(mix.id)}>
                <Pencil size={12} aria-hidden="true" />
                {t("ambient.rename")}
              </Button>
              <Button variant="destructive" size="sm" onClick={() => remove(mix)}>
                <Trash2 size={12} aria-hidden="true" />
                {t("ambient.delete")}
              </Button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function RenameField({ mix, onDone }: { mix: SavedAmbientMix; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(mix.name);
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onDone();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const result = useAppStore.getState().renameAmbientMix(mix.id, name);
      if (result) setError(t(`ambient.nameError.${result}`));
      else onDone();
    }
  };

  return (
    <div className="min-w-0 flex-1">
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus -- the field appears because the user asked to rename; typing must go into it
        autoFocus
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={onDone}
        aria-label={t("ambient.renameLabel", { name: mix.name })}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-7 w-full rounded-md border border-control bg-background px-2 text-xs text-foreground outline-hidden focus:border-primary"
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-caption text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
