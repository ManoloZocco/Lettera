import { useTranslation } from "react-i18next";
import { useAppStore, type AppSettings, type DistractionFreeBackground } from "@/stores/app-store";
import { audioManager } from "@/lib/audio";

export function ExperienceSection() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const {
    setTypingSound,
    setAmbientSound,
    setTypingVolume,
    setAmbientVolume,
    setDistractionFreeBackground,
    setWelcomeSeen,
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
    { id: "none", label: t("common.disable") },
    { id: "cherrymx", label: "Cherry MX" },
    { id: "topre", label: "Topre" },
    { id: "cherry-mx-brown", label: "Cherry MX Brown" },
  ];

  const ambientSounds: { id: AppSettings["ambientSound"]; label: string }[] = [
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
              onClick={() => chooseTypingSound(s.id)}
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
              onPointerUp={previewTypingVolume}
              onKeyUp={previewTypingVolume}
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
              onClick={() => setAmbientSound(s.id)}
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

      {/* Distraction-free Background */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("settings.experience.dfBackground", "Distraction-Free Background")}
          </h3>
          <p className="text-[10px] text-muted-foreground/60">
            {t("settings.experience.dfBackgroundDesc", "Choose a background for distraction-free mode.")}
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {([
            { id: "default", label: t("settings.experience.dfBg.default", "Default"), bg: "var(--background)", color: "var(--foreground)" },
            { id: "warm-paper", label: t("settings.experience.dfBg.warmPaper", "Warm Paper"), bg: "linear-gradient(145deg, #f5f0e8, #e8dfd0)", color: "#3d3429" },
            { id: "cool-night", label: t("settings.experience.dfBg.coolNight", "Cool Night"), bg: "linear-gradient(145deg, #1a1c2e, #252840)", color: "#c5c8d9" },
            { id: "deep-ocean", label: t("settings.experience.dfBg.deepOcean", "Deep Ocean"), bg: "linear-gradient(145deg, #0d1b2a, #1b2838)", color: "#a8c4d9" },
            { id: "forest-mist", label: t("settings.experience.dfBg.forestMist", "Forest Mist"), bg: "linear-gradient(145deg, #1a2e1a, #253525)", color: "#b5ccb5" },
            { id: "sunset-glow", label: t("settings.experience.dfBg.sunsetGlow", "Sunset Glow"), bg: "linear-gradient(145deg, #2d1a1a, #3a2020)", color: "#d9b8a8" },
            { id: "pure-dark", label: t("settings.experience.dfBg.pureDark", "Pure Dark"), bg: "#0a0a0a", color: "#999" },
          ] as const).map((preset) => (
            <button
              key={preset.id}
              onClick={() => setDistractionFreeBackground(preset.id as DistractionFreeBackground)}
              className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-all ${
                settings.distractionFreeBackground === preset.id
                  ? "border-primary/50 ring-1 ring-primary/20"
                  : "border-border hover:border-muted-foreground/30"
              }`}
            >
              <div
                className="w-full aspect-[4/3] rounded-md"
                style={{ background: preset.bg, border: "1px solid rgba(128,128,128,0.15)" }}
              >
                <div className="p-1.5 space-y-0.5">
                  <div className="h-[2px] rounded-full" style={{ background: preset.color, width: "80%", opacity: 0.5 }} />
                  <div className="h-[2px] rounded-full" style={{ background: preset.color, width: "60%", opacity: 0.3 }} />
                  <div className="h-[2px] rounded-full" style={{ background: preset.color, width: "70%", opacity: 0.2 }} />
                </div>
              </div>
              <span className="text-[9px] text-muted-foreground/70 text-center leading-tight">{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Replay the welcome window */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            {t("settings.experience.replayWelcome", "Welcome window")}
          </h3>
          <p className="text-[10px] text-muted-foreground/60">
            {t(
              "settings.experience.replayWelcomeDesc",
              "Open the first-run setup again to review themes, typography and features.",
            )}
          </p>
        </div>

        <button
          onClick={() => {
            setWelcomeSeen(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
            useAppStore.getState().setSettingsOpen(false);
          }}
          className="px-3 py-1.5 rounded-md text-[11px] border border-border bg-background text-muted-foreground hover:border-muted-foreground/30 transition-all"
        >
          {t("settings.experience.replay", "Show again")}
        </button>
      </div>
    </div>
  );
}
