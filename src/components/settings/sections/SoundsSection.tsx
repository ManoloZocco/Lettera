import { useTranslation } from "react-i18next";
import { useAppStore, type AppSettings } from "@/stores/app-store";
import { audioManager } from "@/lib/audio";

/** Typing and ambient sounds, each previewed as it is chosen. */
export function SoundsSection() {
  const { t } = useTranslation();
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

  const ambientSounds: { id: AppSettings["ambientSound"]; label: string }[] = [
    { id: "none", label: t("settings.experience.none", "None") },
    { id: "rain", label: t("settings.experience.ambient.rain", "Rain") },
    { id: "forest", label: t("settings.experience.ambient.forest", "Forest") },
    { id: "whitenoise", label: t("settings.experience.ambient.whitenoise", "White noise") },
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

        <div role="group" aria-labelledby="ambient-sound-heading" className="flex flex-wrap gap-2">
          {ambientSounds.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setAmbientSound(s.id)}
              aria-pressed={settings.ambientSound === s.id}
              className={`px-3 py-1.5 rounded-md text-caption border transition-all ${
                settings.ambientSound === s.id
                  ? "bg-primary border-primary text-primary-foreground font-medium"
                  : "bg-background border-border text-muted-foreground hover:border-muted-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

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
