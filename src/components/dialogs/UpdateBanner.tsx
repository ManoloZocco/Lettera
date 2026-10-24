import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Download, AlertCircle, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { Button } from "@/components/ui/Button";
import {
  describeUpdateProgress,
  installUpdateSafely,
  updateProgressFraction,
  type UpdateProgress,
} from "@/lib/updater";

type BannerState =
  | { phase: "idle" }
  | { phase: "working"; progress: UpdateProgress }
  | { phase: "failed"; title: string; message: string };

export function UpdateBanner() {
  const { t } = useTranslation();
  const pendingUpdate = useAppStore((s) => s.pendingUpdate);
  const setPendingUpdate = useAppStore((s) => s.setPendingUpdate);
  const updateChannel = useAppStore((s) => s.settings.updateChannel);
  const [state, setState] = useState<BannerState>({ phase: "idle" });
  const startedRef = useRef(false);

  const working = state.phase === "working";

  const confirmSave = async (message: string) => {
    const { ask } = await import("@tauri-apps/plugin-dialog");
    return ask(message, {
      title: "Lettera",
      kind: "warning",
      okLabel: t("update.saveAndRestart"),
      cancelLabel: t("common.cancel", "Cancel"),
    });
  };

  const quoted = (names: string[]) => names.map((name) => t("common.quotedName", { name }));
  const postpone = (message: string) =>
    setState({ phase: "failed", title: t("updateBanner.postponed"), message });

  // The banner shows progress from the first step reported, which comes after
  // the confirmation: while the dialog is open nothing has started yet. Until
  // then the button stays on screen, so a second click must not start a
  // second update.
  const handleUpdate = async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    try {
      const result = await installUpdateSafely(
        updateChannel,
        (progress) => setState({ phase: "working", progress }),
        confirmSave,
      );
      switch (result.status) {
        case "blocked":
          postpone(t("update.untitledBlocks"));
          break;
        case "cardModeUnsaved":
          postpone(t("update.cardModeBlocks", { documents: quoted(result.documents) }));
          break;
        case "saveFailed": {
          // Saving by hand cannot help a read-only file: those are told apart.
          const { readOnly, others } = result;
          const parts = [
            readOnly.length > 0 && t("update.readOnlyBlocks", { count: readOnly.length, documents: quoted(readOnly) }),
            others.length > 0 && t("update.saveFailedNamed", { count: others.length, documents: quoted(others) }),
          ].filter(Boolean);
          postpone(parts.length > 0 ? parts.join(" ") : t("update.saveFailed"));
          break;
        }
        case "cancelled":
          setState({ phase: "idle" });
          break;
        case "none":
          // The release vanished between the check and the click.
          setPendingUpdate(null);
          setState({ phase: "idle" });
          break;
      }
    } catch (e) {
      setState({
        phase: "failed",
        title: t("updateBanner.failed", "Aggiornamento non riuscito"),
        message: e instanceof Error ? e.message : String(e),
      });
    } finally {
      startedRef.current = false;
    }
  };

  const handleDismiss = () => {
    setPendingUpdate(null);
    setState({ phase: "idle" });
  };

  const fraction = state.phase === "working" ? updateProgressFraction(state.progress) : null;

  return (
    <AnimatePresence>
      {pendingUpdate && (
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="fixed bottom-4 left-1/2 z-(--z-toast) -translate-x-1/2"
        >
          <div
            className="relative overflow-hidden rounded-xl shadow-xl"
            style={{
              background: "var(--background)",
              border: "1px solid var(--border)",
              // Fixed, so the card doesn't resize as the text changes.
              width: "min(440px, calc(100vw - 32px))",
            }}
          >
            <div className="flex min-h-[54px] items-center gap-3 px-4 py-3">
              {state.phase === "failed" ? (
                <AlertCircle size={15} className="shrink-0 text-destructive" aria-hidden="true" />
              ) : working ? (
                <Loader2 size={15} className="shrink-0 motion-safe:animate-spin text-primary" aria-hidden="true" />
              ) : (
                <Download size={15} className="shrink-0 text-primary" aria-hidden="true" />
              )}

              <div className="min-w-0 flex-1" role="status" aria-live="polite">
                <p className="text-sm tabular-nums text-foreground">
                  {state.phase === "working"
                    ? describeUpdateProgress(state.progress)
                    : state.phase === "failed"
                      ? state.title
                      : t("updateBanner.available", "Lettera {{version}} è disponibile", {
                          version: pendingUpdate.version,
                        })}
                </p>
                {state.phase === "failed" && (
                  <p
                    className="mt-0.5 line-clamp-6 break-words text-xs text-muted-foreground"
                    title={state.message}
                  >
                    {state.message}
                  </p>
                )}
              </div>

              {!working && (
                <Button variant="primary" size="lg" onClick={handleUpdate} className="font-medium">
                  {state.phase === "failed"
                    ? t("updateBanner.retry", "Riprova")
                    : t("updateBanner.updateAndRelaunch", "Aggiorna e riavvia")}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={handleDismiss}
                disabled={working}
                aria-label={t("common.close", "Close")}
              >
                <X size={14} aria-hidden="true" />
              </Button>
            </div>

            {working && (
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground/5" aria-hidden="true">
                {fraction === null ? (
                  <div className="h-full w-full motion-safe:animate-pulse bg-primary/40" />
                ) : (
                  <div
                    className="h-full bg-primary transition-[width] duration-200 ease-out"
                    style={{ width: `${fraction * 100}%` }}
                  />
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
