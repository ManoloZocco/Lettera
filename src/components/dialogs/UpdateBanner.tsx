import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Download, AlertCircle, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import {
  describeUpdateProgress,
  installUpdate,
  updateProgressFraction,
  type UpdateProgress,
} from "@/lib/updater";

type BannerState =
  | { phase: "idle" }
  | { phase: "working"; progress: UpdateProgress }
  | { phase: "failed"; message: string };

export function UpdateBanner() {
  const { t } = useTranslation();
  const pendingUpdate = useAppStore((s) => s.pendingUpdate);
  const setPendingUpdate = useAppStore((s) => s.setPendingUpdate);
  const updateChannel = useAppStore((s) => s.settings.updateChannel);
  const [state, setState] = useState<BannerState>({ phase: "idle" });

  const working = state.phase === "working";

  const handleUpdate = async () => {
    setState({ phase: "working", progress: { type: "checking" } });
    try {
      const version = await installUpdate(updateChannel, (progress) =>
        setState({ phase: "working", progress }),
      );
      // Null means the release vanished between the check and the click.
      if (!version) {
        setPendingUpdate(null);
        setState({ phase: "idle" });
      }
    } catch (e) {
      setState({ phase: "failed", message: e instanceof Error ? e.message : String(e) });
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
          className="fixed bottom-4 left-1/2 z-[200] -translate-x-1/2"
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
                <AlertCircle size={15} className="shrink-0 text-destructive" aria-hidden />
              ) : working ? (
                <Loader2 size={15} className="shrink-0 animate-spin text-primary" aria-hidden />
              ) : (
                <Download size={15} className="shrink-0 text-primary" aria-hidden />
              )}

              <div className="min-w-0 flex-1" role="status" aria-live="polite">
                <p className="text-sm tabular-nums text-foreground">
                  {state.phase === "working"
                    ? describeUpdateProgress(state.progress)
                    : state.phase === "failed"
                      ? t("updateBanner.failed", "Aggiornamento non riuscito")
                      : t("updateBanner.available", "Lettera {{version}} è disponibile", {
                          version: pendingUpdate.version,
                        })}
                </p>
                {state.phase === "failed" && (
                  <p
                    className="mt-0.5 truncate text-xs text-muted-foreground"
                    title={state.message}
                  >
                    {state.message}
                  </p>
                )}
              </div>

              {!working && (
                <button
                  onClick={handleUpdate}
                  className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  {state.phase === "failed"
                    ? t("updateBanner.retry", "Riprova")
                    : t("updateBanner.updateAndRelaunch", "Aggiorna e riavvia")}
                </button>
              )}
              <button
                onClick={handleDismiss}
                disabled={working}
                className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground disabled:opacity-40"
                aria-label={t("common.close", "Close")}
              >
                <X size={14} />
              </button>
            </div>

            {working && (
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground/5" aria-hidden>
                {fraction === null ? (
                  <div className="h-full w-full animate-pulse bg-primary/40" />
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
