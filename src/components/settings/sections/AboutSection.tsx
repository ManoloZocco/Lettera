import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink, Sparkles, RefreshCw } from "lucide-react";
import { useAppStore, type UpdateChannel } from "@/stores/app-store";
import { CURRENT_VERSION } from "@/content/release-notes";
import { announceUpdateToEditor, checkForUpdates } from "@/lib/updater";
import { openExternalUrl } from "@/lib/tauri";
import { getDesktopSystemInfo } from "@/lib/platform";
import { SettingRow } from "../shared";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Button } from "@/components/ui/Button";

/**
 * Commit SHA (short). Populated at build-time via `VITE_COMMIT_SHA`; falls
 * back to `"local"` for unreleased dev builds.
 */
const COMMIT_SHA: string =
  (import.meta.env as unknown as { VITE_COMMIT_SHA?: string }).VITE_COMMIT_SHA
    ?? "local";

// The source repo is private: links point at the public releases repo, where
// the installers and the installation guide live.
const RELEASES_URL = "https://github.com/ManoloZocco/lettera-releases/releases";
const INSTALL_GUIDE_URL = "https://github.com/ManoloZocco/lettera-releases#readme";

/** The webview opens no new windows: links go to the system's browser. */
const openInBrowser = (url: string) => (e: MouseEvent) => {
  e.preventDefault();
  void openExternalUrl(url).catch((err) => console.error("Failed to open URL:", err));
};

type OsInfo = {
  /** Human-readable OS family, e.g. "macOS", "Linux". */
  family: string;
  /** Optional platform-specific details appended after the family. */
  details?: string;
};

async function resolveOsInfo(): Promise<OsInfo> {
  const systemInfo = await getDesktopSystemInfo();
  const [family, ...rest] = systemInfo.split(", ");
  return { family: family || "unknown", details: rest.join(", ") || undefined };
}

export function AboutSection() {
  const { t } = useTranslation();
  const updateChannel = useAppStore((s) => s.settings.updateChannel);
  const setUpdateChannel = useAppStore((s) => s.setUpdateChannel);
  const setWhatsNewOpen = useAppStore((s) => s.setWhatsNewOpen);

  const [version, setVersion] = useState<string>(CURRENT_VERSION);
  const [osInfo, setOsInfo] = useState<OsInfo>({ family: "" });

  // Resolve runtime version — Tauri when available, otherwise the build-time
  // constant from `release-notes.ts`.
  useEffect(() => {
    let cancelled = false;
    import("@tauri-apps/api/app")
      .then((mod) => mod.getVersion())
      .then((v) => {
        if (!cancelled && v) setVersion(v);
      })
      .catch(() => {
        /* web dev — keep CURRENT_VERSION fallback */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    resolveOsInfo().then((info) => {
      if (!cancelled) setOsInfo(info);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const channelOptions = useMemo(
    () =>
      (["stable", "beta", "dev"] as UpdateChannel[]).map((id) => ({
        value: id,
        label: t(`about.channel.${id}`),
      })),
    [t],
  );

  const handleCheckForUpdates = async () => {
    const version = await checkForUpdates({ channel: updateChannel });
    if (version) await announceUpdateToEditor(version).catch(() => {});
  };

  return (
    <div className="space-y-6">
      {/* Identity block */}
      <div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-base font-semibold text-foreground">Lettera</h3>
          <span className="text-xs text-muted-foreground">
            {t("about.version", "Version")} {version}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-caption">
          <dt className="text-muted-foreground">
            {t("about.commit", "Commit")}
          </dt>
          <dd className="font-mono text-muted-foreground">{COMMIT_SHA}</dd>
          <dt className="text-muted-foreground">{t("about.os", "OS")}</dt>
          <dd className="text-muted-foreground">
            {osInfo.family}
            {osInfo.details ? ` · ${osInfo.details}` : ""}
          </dd>
        </dl>
      </div>

      {/* Update channel */}
      <div className="pt-4 border-t border-border space-y-3">
        <SettingRow
          label={t("about.channel", "Update channel")}
          description={t(
            "about.channelDesc",
            "Choose which builds you want to receive.",
          )}
        >
          <SegmentedControl<UpdateChannel>
            options={channelOptions}
            value={updateChannel}
            onChange={setUpdateChannel}
          />
        </SettingRow>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="md"
            onClick={handleCheckForUpdates}
            className="gap-1.5"
          >
            <RefreshCw aria-hidden="true" size={12} />
            {t("about.checkForUpdates", "Check for updates")}
          </Button>
          <Button variant="outline" size="md"
            onClick={() => setWhatsNewOpen(true)}
            className="gap-1.5 px-2.5 text-caption"
          >
            <Sparkles aria-hidden="true" size={12} />
            {t("about.whatsNew", "What's New")}
          </Button>
        </div>
      </div>

      {/* Links */}
      <div className="pt-4 border-t border-border flex flex-col items-start gap-1">
        <a
          href={RELEASES_URL}
          onClick={openInBrowser(RELEASES_URL)}
          className="inline-flex h-6 items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
        >
          {t("about.links.releases", "Downloads and releases")}
          <ExternalLink aria-hidden="true" size={11} />
          <span className="sr-only">{t("common.opensInNewWindow")}</span>
        </a>
        <a
          href={INSTALL_GUIDE_URL}
          onClick={openInBrowser(INSTALL_GUIDE_URL)}
          className="inline-flex h-6 items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
        >
          {t("about.links.installGuide", "Installation guide")}
          <ExternalLink aria-hidden="true" size={11} />
          <span className="sr-only">{t("common.opensInNewWindow")}</span>
        </a>
      </div>

      {/* Help: replay the first-run Welcome window */}
      <div className="pt-4 border-t border-border">
        <SettingRow
          label={t("settings.experience.replayWelcome", "Welcome window")}
          description={t(
            "settings.experience.replayWelcomeDesc",
            "Open the first-run setup again to review themes, typography and features.",
          )}
        >
          <button
            type="button"
            onClick={() => {
              useAppStore.getState().setWelcomeSeen(false);
              useAppStore.getState().setSettingsOpen(false);
            }}
            className="px-3 py-1.5 rounded-md text-caption border border-border bg-background text-muted-foreground hover:border-muted-foreground transition-all"
          >
            {t("settings.experience.replay", "Show again")}
          </button>
        </SettingRow>
      </div>

      {/* Credits */}
      <div className="pt-4 border-t border-border">
        <p className="text-caption text-muted-foreground">
          {t("app.tagline")}
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          © Lettera · MIT License
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          {t(
            "about.soundCredit",
            "Cherry MX and Topre typing sounds from the Mechvibes sound packs (MIT License).",
          )}
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          {t("about.thesaurusCredit")}
        </p>
      </div>
    </div>
  );
}
