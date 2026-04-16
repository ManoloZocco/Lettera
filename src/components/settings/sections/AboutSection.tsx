import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink, Sparkles, RefreshCw } from "lucide-react";
import { useAppStore, type UpdateChannel } from "@/stores/app-store";
import { CURRENT_VERSION } from "@/content/release-notes";
import { checkForUpdates } from "@/lib/updater";
import { SegmentedControl, Toggle, SettingRow } from "../shared";

/**
 * Commit SHA (short). Populated at build-time via `VITE_COMMIT_SHA`; falls
 * back to `"local"` for unreleased dev builds.
 */
const COMMIT_SHA: string =
  (import.meta.env as unknown as { VITE_COMMIT_SHA?: string }).VITE_COMMIT_SHA
    ?? "local";

/** Placeholder GitHub URL; overridden once the repo is public. */
const GITHUB_URL = "https://github.com/ManoloZocco/Lettera";
const DOCS_URL = "https://github.com/ManoloZocco/Lettera#readme";

type OsInfo = {
  /** Human-readable OS family, e.g. "macOS", "Linux". */
  family: string;
  /** Optional platform-specific details appended after the family. */
  details?: string;
};

async function resolveOsInfo(): Promise<OsInfo> {
  // Prefer the Tauri OS plugin when present — it exposes rich, accurate info.
  try {
    const mod = await import("@tauri-apps/plugin-os");
    const family = (await mod.platform()) ?? "unknown";
    let details: string | undefined;
    try {
      details = (await mod.version()) ?? undefined;
    } catch {
      /* version may not be available in web dev */
    }
    return { family, details };
  } catch {
    // Web / non-Tauri fallback — `navigator.platform` is deprecated but still
    // gives a useful hint during browser dev.
    return { family: navigator.platform || "web" };
  }
}

export function AboutSection() {
  const { t } = useTranslation();
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const setSkipStartScreen = useAppStore((s) => s.setSkipStartScreen);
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

  // TODO(channels): wire updateChannel into the updater wrapper so beta/dev
  // channels resolve to tag-specific endpoints. See docs/RELEASING.md.
  const handleCheckForUpdates = async () => {
    await checkForUpdates();
  };

  return (
    <div className="space-y-6">
      {/* Identity block */}
      <div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-base font-semibold text-foreground">Lettera</h3>
          <span className="text-xs text-muted-foreground/70">
            {t("about.version", "Version")} {version}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[11px]">
          <dt className="text-muted-foreground/70">
            {t("about.commit", "Commit")}
          </dt>
          <dd className="font-mono text-muted-foreground">{COMMIT_SHA}</dd>
          <dt className="text-muted-foreground/70">{t("about.os", "OS")}</dt>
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
          <button
            onClick={handleCheckForUpdates}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
          >
            <RefreshCw size={12} />
            {t("about.checkForUpdates", "Check for updates")}
          </button>
          <button
            onClick={() => setWhatsNewOpen(true)}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
          >
            <Sparkles size={12} />
            {t("about.whatsNew", "What's New")}
          </button>
        </div>
      </div>

      {/* Links */}
      <div className="pt-4 border-t border-border space-y-2">
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {t("about.links.github", "GitHub repository")}
          <ExternalLink size={11} />
        </a>
        <br />
        <a
          href={DOCS_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {t("about.links.docs", "Documentation")}
          <ExternalLink size={11} />
        </a>
      </div>

      {/* General preference retained from the original section */}
      <div className="pt-4 border-t border-border">
        <SettingRow label={t("settings.about.skipStartScreen")}>
          <Toggle checked={skipStartScreen} onChange={setSkipStartScreen} />
        </SettingRow>
      </div>

      {/* Credits */}
      <div className="pt-4 border-t border-border">
        <p className="text-[11px] text-muted-foreground/70">
          {t("app.tagline")}
        </p>
        <p className="mt-1 text-[10px] text-muted-foreground/50">
          © Lettera · MIT License
        </p>
      </div>
    </div>
  );
}
