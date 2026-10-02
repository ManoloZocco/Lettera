import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download } from "lucide-react";
import { useAppStore, type AppSettings } from "@/stores/app-store";
import { audioManager } from "@/lib/audio";
import {
  AMBIENT_GROUPS,
  NOISE_CHOICES,
  NOISE_GROUP_LABEL_KEY,
  ambientDownloadSize,
  downloadAmbient,
  isRecordedAmbient,
  listDownloadedAmbient,
  type AmbientType,
  type RecordedAmbientId,
} from "@/lib/ambient-sounds";

function choiceClass(selected: boolean): string {
  return `px-3 py-1.5 rounded-md text-caption border transition-all ${
    selected
      ? "bg-primary border-primary text-primary-foreground font-medium"
      : "bg-background border-border text-muted-foreground hover:border-muted-foreground"
  }`;
}

/**
 * Which recorded sounds are downloaded, and the downloads in flight. A
 * recorded sound becomes the setting only once its download has finished, so
 * the editor window, which plays it, never waits on a file that is not there.
 */
function useAmbientDownloads(onReady: (id: RecordedAmbientId) => void) {
  const [downloaded, setDownloaded] = useState<ReadonlySet<RecordedAmbientId>>(new Set());
  const [progress, setProgress] = useState<Partial<Record<RecordedAmbientId, number>>>({});
  const [failed, setFailed] = useState<RecordedAmbientId | null>(null);
  // The sound chosen last: a download that finishes after another choice
  // must not take the setting back.
  const latest = useRef<AmbientType | null>(null);

  useEffect(() => {
    let cancelled = false;
    listDownloadedAmbient()
      .then((ids) => {
        if (!cancelled) setDownloaded(new Set(ids));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = async (id: AmbientType, apply: (id: AmbientType) => void) => {
    latest.current = id;
    setFailed(null);
    if (!isRecordedAmbient(id) || downloaded.has(id)) {
      apply(id);
      return;
    }
    if (progress[id] !== undefined) return;

    setProgress((p) => ({ ...p, [id]: 0 }));
    try {
      await downloadAmbient(id, ({ downloaded: done, total }) =>
        setProgress((p) => ({ ...p, [id]: total > 0 ? done / total : 0 })),
      );
      setDownloaded((d) => new Set(d).add(id));
      if (latest.current === id) onReady(id);
    } catch (err) {
      console.error("Failed to download ambient sound:", err);
      if (latest.current === id) setFailed(id);
    } finally {
      setProgress((p) => {
        const next = { ...p };
        delete next[id];
        return next;
      });
    }
  };

  return { downloaded, progress, failed, choose };
}

/** Typing and ambient sounds, each previewed as it is chosen. */
export function SoundsSection() {
  const { t, i18n } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const {
    setTypingSound,
    setAmbientSound,
    setTypingVolume,
    setAmbientVolume,
  } = useAppStore();

  /**
   * Plays the typing sound once so the choice can be heard while making it.
   * Settings can live in their own window, where no editor is mounted and
   * `useAudio` never runs, so the buffer and volume have to be primed here
   * rather than assumed.
   */
  const previewTypingSound = async (id: AppSettings["typingSound"], volume: number) => {
    if (id === "none") return;
    audioManager.setTypingVolume(volume);
    await audioManager.loadTypingSound(id);
    audioManager.playTyping("Space");
  };

  const chooseTypingSound = (id: AppSettings["typingSound"]) => {
    setTypingSound(id);
    void previewTypingSound(id, settings.typingVolume);
  };

  /**
   * Previews on release rather than on every `change`: dragging the slider
   * fires continuously, which would stack dozens of overlapping one-shots.
   */
  const previewTypingVolume = () => {
    void previewTypingSound(settings.typingSound, settings.typingVolume);
  };

  const typingSounds: { id: AppSettings["typingSound"]; label: string }[] = [
    { id: "none", label: t("settings.experience.none", "None") },
    { id: "cherrymx", label: "Cherry MX" },
    { id: "topre", label: "Topre" },
    { id: "cherry-mx-brown", label: "Cherry MX Brown" },
  ];

  const ambient = useAmbientDownloads(setAmbientSound);
  const chooseAmbient = (id: AmbientType) => void ambient.choose(id, setAmbientSound);
  const megabytes = new Intl.NumberFormat(i18n?.language, { maximumFractionDigits: 1 });

  const renderRecorded = (id: RecordedAmbientId, labelKey: string) => {
    const label = t(labelKey);
    const fraction = ambient.progress[id];
    const isDownloading = fraction !== undefined;
    const needsDownload = !ambient.downloaded.has(id) && !isDownloading;
    const sizeNote = t("settings.experience.ambient.download", {
      size: `${megabytes.format(ambientDownloadSize(id) / 1e6)} MB`,
    });
    return (
      <button
        key={id}
        type="button"
        onClick={() => chooseAmbient(id)}
        aria-pressed={settings.ambientSound === id}
        aria-busy={isDownloading || undefined}
        title={needsDownload ? sizeNote : undefined}
        className={`${choiceClass(settings.ambientSound === id)} inline-flex items-center gap-1.5`}
      >
        {label}
        {needsDownload && (
          <>
            <Download size={11} aria-hidden="true" className="opacity-60" />
            <span className="sr-only">{`, ${sizeNote}`}</span>
          </>
        )}
        {isDownloading && (
          <span className="tabular-nums opacity-80">
            {t("settings.experience.ambient.downloading", { percent: Math.round(fraction * 100) })}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-8">
      {/* Typing Sound */}
      <div className="space-y-4">
        <div>
          <h3 id="typing-sound-heading" className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("settings.experience.typingSound", "Typing Sound")}
          </h3>
          <p className="text-caption text-muted-foreground">
            {t("settings.experience.typingSoundDesc", "Mechanical feedback while you type.")}
          </p>
        </div>
        
        <div role="group" aria-labelledby="typing-sound-heading" className="flex flex-wrap gap-2">
          {typingSounds.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => chooseTypingSound(s.id)}
              aria-pressed={settings.typingSound === s.id}
              className={`px-3 py-1.5 rounded-md text-caption border transition-all ${
                settings.typingSound === s.id
                  ? "bg-primary border-primary text-primary-foreground font-medium"
                  : "bg-background border-border text-muted-foreground hover:border-muted-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {settings.typingSound !== "none" && (
          <div className="flex items-center gap-4">
            <span className="text-caption text-muted-foreground w-12">{t("settings.experience.volume", "Volume")}</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.typingVolume}
              onChange={(e) => setTypingVolume(parseFloat(e.target.value))}
              aria-label={t("settings.experience.volume", "Volume")}
              aria-valuetext={`${Math.round(settings.typingVolume * 100)}%`}
              onPointerUp={previewTypingVolume}
              onKeyUp={previewTypingVolume}
              className="flex-1 h-1 bg-foreground/10 rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <span className="text-caption tabular-nums text-muted-foreground w-8 text-right">
              {Math.round(settings.typingVolume * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Ambient Sound */}
      <div className="space-y-4">
        <div>
          <h3 id="ambient-sound-heading" className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("settings.experience.ambientSound", "Ambient Sound")}
          </h3>
          <p className="text-caption text-muted-foreground">
            {t("settings.experience.ambientSoundDesc", "Atmospheric background audio for focus.")}
          </p>
        </div>

        <div role="group" aria-labelledby="ambient-sound-heading" className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => chooseAmbient("none")}
              aria-pressed={settings.ambientSound === "none"}
              className={choiceClass(settings.ambientSound === "none")}
            >
              {t("settings.experience.none", "None")}
            </button>
          </div>

          {AMBIENT_GROUPS.map((group) => (
            <div key={group.labelKey} className="flex items-center gap-3">
              <span id={`ambient-${group.variants[0]!.id}`} className="w-20 shrink-0 text-caption text-muted-foreground">
                {t(group.labelKey)}
              </span>
              <div role="group" aria-labelledby={`ambient-${group.variants[0]!.id}`} className="flex flex-wrap gap-2">
                {group.variants.map((v) => renderRecorded(v.id, v.labelKey))}
              </div>
            </div>
          ))}

          <div className="flex items-center gap-3">
            <span id="ambient-noise" className="w-20 shrink-0 text-caption text-muted-foreground">
              {t(NOISE_GROUP_LABEL_KEY)}
            </span>
            <div role="group" aria-labelledby="ambient-noise" className="flex flex-wrap gap-2">
              {NOISE_CHOICES.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => chooseAmbient(n.id)}
                  aria-pressed={settings.ambientSound === n.id}
                  className={choiceClass(settings.ambientSound === n.id)}
                >
                  {t(n.labelKey)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {ambient.failed && (
          <p role="alert" className="text-caption text-destructive">
            {t("settings.experience.ambient.downloadFailed")}
          </p>
        )}
        <p className="text-caption text-muted-foreground">{t("settings.experience.ambient.downloadNote")}</p>

        {settings.ambientSound !== "none" && (
          <div className="flex items-center gap-4">
            <span className="text-caption text-muted-foreground w-12">{t("settings.experience.volume", "Volume")}</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.ambientVolume}
              onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
              aria-label={t("settings.experience.volume", "Volume")}
              aria-valuetext={`${Math.round(settings.ambientVolume * 100)}%`}
              className="flex-1 h-1 bg-foreground/10 rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <span className="text-caption tabular-nums text-muted-foreground w-8 text-right">
              {Math.round(settings.ambientVolume * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
