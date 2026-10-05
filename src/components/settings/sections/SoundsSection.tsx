import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore, type AppSettings } from "@/stores/app-store";
import { preloadTypingSounds, previewTypingSound as playPreview } from "@/lib/sound-preview";
import { AmbientMixer } from "@/components/ambient/AmbientMixer";
import { SavedMixesList } from "@/components/ambient/SavedMixesList";

/** Typing sounds, previewed as they are chosen, and the ambient mixer. */
export function SoundsSection() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const {
    setTypingSound,
    setTypingVolume,
  } = useAppStore();

  /**
   * Plays the typing sound once so the choice can be heard while making it.
   * From the settings window the editor window plays it: see sound-preview.ts.
   */
  const previewTypingSound = (id: AppSettings["typingSound"], volume: number) =>
    playPreview({ sound: id, volume }, useAppStore.getState().windowLabel);

  // Decoded before the first click, so that the preview sounds at once.
  useEffect(() => {
    void preloadTypingSounds(useAppStore.getState().windowLabel);
  }, []);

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


      {/* Ambient sounds */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("ambient.title")}
          </h3>
          <p className="text-caption text-muted-foreground">
            {t("settings.experience.ambientSoundDesc", "Atmospheric background audio for focus.")}
          </p>
        </div>
        <AmbientMixer context="settings" />
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("ambient.savedMixes")}
        </h3>
        <SavedMixesList />
      </div>
    </div>
  );
}
