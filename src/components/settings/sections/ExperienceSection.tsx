import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";

export function ExperienceSection() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const {
    setTypingSound,
    setAmbientSound,
    setTypingVolume,
    setAmbientVolume,
  } = useAppStore();

  const typingSounds = [
    { id: "none", label: t("common.disable") },
    { id: "typewriter", label: "Typewriter" },
    { id: "mechanical", label: "Mechanical" },
    { id: "click", label: "Click" },
  ];

  const ambientSounds = [
    { id: "none", label: t("common.disable") },
    { id: "rain", label: "Rain" },
    { id: "forest", label: "Forest" },
    { id: "whitenoise", label: "White Noise" },
  ];

  return (
    <div className="space-y-8">
      {/* Typing Sound */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("settings.experience.typingSound", "Typing Sound")}
          </h3>
          <p className="text-[10px] text-muted-foreground/60">
            {t("settings.experience.typingSoundDesc", "Mechanical feedback while you type.")}
          </p>
        </div>
        
        <div className="flex flex-wrap gap-2">
          {typingSounds.map((s) => (
            <button
              key={s.id}
              onClick={() => setTypingSound(s.id as any)}
              className={`px-3 py-1.5 rounded-md text-[11px] border transition-all ${
                settings.typingSound === s.id
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-background border-border text-muted-foreground hover:border-muted-foreground/30"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {settings.typingSound !== "none" && (
          <div className="flex items-center gap-4">
            <span className="text-[10px] text-muted-foreground w-12">Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.typingVolume}
              onChange={(e) => setTypingVolume(parseFloat(e.target.value))}
              className="flex-1 h-1 bg-foreground/10 rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <span className="text-[10px] tabular-nums text-muted-foreground w-8 text-right">
              {Math.round(settings.typingVolume * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Ambient Sound */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("settings.experience.ambientSound", "Ambient Sound")}
          </h3>
          <p className="text-[10px] text-muted-foreground/60">
            {t("settings.experience.ambientSoundDesc", "Atmospheric background audio for focus.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {ambientSounds.map((s) => (
            <button
              key={s.id}
              onClick={() => setAmbientSound(s.id as any)}
              className={`px-3 py-1.5 rounded-md text-[11px] border transition-all ${
                settings.ambientSound === s.id
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-background border-border text-muted-foreground hover:border-muted-foreground/30"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {settings.ambientSound !== "none" && (
          <div className="flex items-center gap-4">
            <span className="text-[10px] text-muted-foreground w-12">Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.ambientVolume}
              onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
              className="flex-1 h-1 bg-foreground/10 rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <span className="text-[10px] tabular-nums text-muted-foreground w-8 text-right">
              {Math.round(settings.ambientVolume * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
