import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { X, ExternalLink, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import {
  RELEASE_NOTES,
  CURRENT_VERSION,
  releaseNotesUpTo,
  BUILD_DATE,
  type ReleaseTag,
} from "@/content/release-notes";

const ALL_RELEASES_URL = "https://github.com/ManoloZocco/lettera-releases/releases";

function tagToTone(tag: ReleaseTag): string {
  switch (tag) {
    // The tag is a word, so colour only has to separate "new" from the rest;
    // the tinted blue and green it used to have were under 4.5:1 on light themes.
    case "new":
      return "bg-primary text-primary-foreground border-primary";
    case "improved":
      return "bg-foreground/10 text-foreground border-border";
    case "fixed":
      return "bg-transparent text-foreground border-foreground/40";
  }
}

export function WhatsNewDialog() {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.whatsNewOpen);
  const setOpen = useAppStore((s) => s.setWhatsNewOpen);
  const setLastSeenVersion = useAppStore((s) => s.setLastSeenVersion);

  // Prefer the runtime Tauri app version when we can resolve it; otherwise
  // fall back to the compile-time CURRENT_VERSION. It sets the title and
  // caps the list, so no entry newer than the running build is shown.
  const [resolvedVersion, setResolvedVersion] = useState<string>(CURRENT_VERSION);
  useEffect(() => {
    let cancelled = false;
    import("@tauri-apps/api/app")
      .then((mod) => mod.getVersion())
      .then((v) => {
        if (!cancelled && v) setResolvedVersion(v);
      })
      .catch(() => {
        /* non-Tauri / web dev — keep fallback */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const notes = releaseNotesUpTo(RELEASE_NOTES, resolvedVersion);
  const latest = notes[0];
  const displayVersion = resolvedVersion;
  // The header shows when THIS build was produced, not the date of the
  // newest hand-written changelog entry below — those two can drift apart
  // once a version ships without a matching RELEASE_NOTES entry.
  const headerDate = BUILD_DATE ?? latest?.date;

  const handleDismiss = () => {
    setLastSeenVersion(resolvedVersion);
    setOpen(false);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          // Persist "seen" whenever the dialog closes (Esc / overlay / X / Got it).
          setLastSeenVersion(resolvedVersion);
        }
        setOpen(next);
      }}
    >
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-[110] bg-black/40 backdrop-blur-sm"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="fixed left-1/2 top-1/2 z-[110] w-[92vw] max-w-[640px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-background shadow-2xl focus:outline-hidden"
                style={{
                  border: "1px solid var(--border)",
                  maxHeight: "80vh",
                  display: "flex",
                  flexDirection: "column",
                }}
                aria-describedby={undefined}
              >
                {/* Header */}
                <div
                  className="flex items-start gap-3 px-6 pt-5 pb-4 shrink-0"
                  style={{ borderBottom: "1px solid var(--border)" }}
                >
                  <div className="shrink-0 mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                    <Sparkles size={18} aria-hidden />
                  </div>
                  <div className="flex-1 min-w-0">
                    <Dialog.Title className="text-base font-semibold text-foreground">
                      {t("whatsNew.title", "What's New in Lettera {{version}}", {
                        version: displayVersion,
                      })}
                    </Dialog.Title>
                    {headerDate && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {new Date(headerDate).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </p>
                    )}
                  </div>
                  <Dialog.Close
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
                    aria-label={t("common.close", "Close")}
                  >
                    <X aria-hidden="true" size={16} />
                  </Dialog.Close>
                </div>

                {/* Body: grouped by version */}
                <div className="flex-1 overflow-y-auto scrollbar-thin px-6 py-5 space-y-6">
                  {notes.map((release) => (
                    <section key={release.version}>
                      <header className="flex items-baseline gap-2 mb-3">
                        <h3 className="text-sm font-semibold text-foreground">
                          v{release.version}
                        </h3>
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(release.date).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </header>
                      <ul className="space-y-3">
                        {release.highlights.map((h, idx) => (
                          <li
                            key={`${release.version}-${idx}`}
                            className="flex items-start gap-3"
                          >
                            {h.tag && (
                              <span
                                className={`shrink-0 mt-0.5 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider ${tagToTone(
                                  h.tag,
                                )}`}
                              >
                                {t(`whatsNew.tag.${h.tag}`, h.tag)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm text-foreground">
                                {h.title}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                                {h.description}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>

                {/* Footer */}
                <div
                  className="flex items-center justify-between gap-3 px-6 py-3 shrink-0"
                  style={{
                    borderTop: "1px solid var(--border)",
                    backgroundColor: "rgba(0,0,0,0.02)",
                  }}
                >
                  <a
                    href={ALL_RELEASES_URL}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-6 items-center gap-1.5 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
                  >
                    {t("whatsNew.seeAll", "See all releases")}
                    <ExternalLink aria-hidden="true" size={11} />
                    <span className="sr-only">{t("common.opensInNewWindow")}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="h-8 px-4 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity"
                  >
                    {t("whatsNew.gotIt", "Got it")}
                  </button>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
