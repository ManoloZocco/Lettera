import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogTitle } from "@/components/ui/Dialog";
import { MAX_MIX_NAME, nextMixName } from "@/lib/ambient-mix";
import { useAppStore } from "@/stores/app-store";

/**
 * Names the mix being saved. Opened from the mixer, which may itself sit in
 * the status bar panel: the dialog uses the raised layer so it lands above it.
 */
export function SaveMixDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} layer="raised" className="w-[92vw] max-w-[360px] p-5">
      {open && <SaveMixForm onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

/** Mounted with the dialog, so every opening starts from a fresh suggestion. */
function SaveMixForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(() =>
    nextMixName(useAppStore.getState().settings.ambientMixes, t("ambient.mixDefaultName")),
  );
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = useAppStore.getState().saveAmbientMix(name);
    if (result === null) {
      onDone();
      return;
    }
    setError(
      result === "limit"
        ? t("ambient.limitReached")
        : result === "nothingOn"
          ? t("ambient.nothingToSave")
          : t(`ambient.nameError.${result}`),
    );
  };

  return (
    <form onSubmit={submit}>
      <DialogTitle className="text-sm font-semibold">{t("ambient.saveMixTitle")}</DialogTitle>
      <label htmlFor={inputId} className="mt-4 block text-caption text-muted-foreground">
        {t("ambient.mixName")}
      </label>
      <input
        id={inputId}
        value={name}
        maxLength={MAX_MIX_NAME + 10}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="mt-1.5 h-8 w-full rounded-md border border-control bg-background px-2 text-xs text-foreground outline-hidden focus:border-primary"
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-caption text-destructive">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          {t("common.cancel")}
        </Button>
        <Button variant="primary" type="submit">
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}
