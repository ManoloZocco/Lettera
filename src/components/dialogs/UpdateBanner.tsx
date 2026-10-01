import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { checkForUpdates } from "@/lib/updater";

export function UpdateBanner() {
  const { t } = useTranslation();
  const pendingUpdate = useAppStore((s) => s.pendingUpdate);
  const setPendingUpdate = useAppStore((s) => s.setPendingUpdate);
  const updateChannel = useAppStore((s) => s.settings.updateChannel);
  const [installing, setInstalling] = useState(false);

  const handleUpdate = async () => {
    setInstalling(true);
    await checkForUpdates({ silent: true, channel: updateChannel });
    setInstalling(false);
  };

  const handleDismiss = () => setPendingUpdate(null);

  return (
    <AnimatePresence>
      {pendingUpdate && (
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          role="status"
          aria-busy={installing}
          className="fixed bottom-4 left-1/2 z-[200] -translate-x-1/2"
        >
          <div
            className="flex items-center gap-3 rounded-xl px-4 py-3 shadow-xl"
            style={{
              background: "var(--background)",
              border: "1px solid var(--border)",
              minWidth: "320px",
              maxWidth: "480px",
            }}
          >
            <Download size={15} className="shrink-0 text-primary" aria-hidden="true" />
            <p className="flex-1 text-sm text-foreground">
              {t("updateBanner.available", "Lettera {{version}} è disponibile", {
                version: pendingUpdate.version,
              })}
            </p>
            <button
              type="button"
              onClick={handleUpdate}
              disabled={installing}
              className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {installing
                ? t("updateBanner.installing", "Aggiornamento in corso…")
                : t("updateBanner.updateAndRelaunch", "Aggiorna e rilancia")}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              disabled={installing}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground disabled:opacity-40"
              aria-label={t("common.close", "Close")}
            >
              <X aria-hidden="true" size={14} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
