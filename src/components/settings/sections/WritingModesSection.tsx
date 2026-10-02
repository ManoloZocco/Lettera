import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  useAppStore,
  type DistractionFreeBackground,
  type FocusModeScope,
} from "@/stores/app-store";
import { SettingRow, SearchableBlock, SettingsGroupTitle } from "../shared";
import { Toggle } from "@/components/ui/Toggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NumberStepper } from "@/components/ui/NumberStepper";

const DF_BACKGROUNDS = [
  { id: "default", labelKey: "settings.experience.dfBg.default", bg: "var(--background)", color: "var(--foreground)" },
  { id: "warm-paper", labelKey: "settings.experience.dfBg.warmPaper", bg: "linear-gradient(145deg, #f5f0e8, #e8dfd0)", color: "#3d3429" },
  { id: "cool-night", labelKey: "settings.experience.dfBg.coolNight", bg: "linear-gradient(145deg, #1a1c2e, #252840)", color: "#c5c8d9" },
  { id: "deep-ocean", labelKey: "settings.experience.dfBg.deepOcean", bg: "linear-gradient(145deg, #0d1b2a, #1b2838)", color: "#a8c4d9" },
  { id: "forest-mist", labelKey: "settings.experience.dfBg.forestMist", bg: "linear-gradient(145deg, #1a2e1a, #253525)", color: "#b5ccb5" },
  { id: "sunset-glow", labelKey: "settings.experience.dfBg.sunsetGlow", bg: "linear-gradient(145deg, #2d1a1a, #3a2020)", color: "#d9b8a8" },
  { id: "pure-dark", labelKey: "settings.experience.dfBg.pureDark", bg: "#0a0a0a", color: "#999" },
] as const;

/**
 * Focus, typewriter and distraction-free in one place, in the order the
 * Welcome window presents them: each mode's options sit together instead of
 * being spread over Editor, Experience and a tab of their own.
 */
export function WritingModesSection() {
  const { t } = useTranslation();
  const focusModeScope = useAppStore((s) => s.settings.focusModeScope);
  const setFocusModeScope = useAppStore((s) => s.setFocusModeScope);
  const focusModeOpacity = useAppStore((s) => s.settings.focusModeOpacity);
  const setFocusModeOpacity = useAppStore((s) => s.setFocusModeOpacity);
  const typewriterPosition = useAppStore((s) => s.settings.typewriterPosition);
  const setTypewriterPosition = useAppStore((s) => s.setTypewriterPosition);
  const typewriterScrollOnClick = useAppStore((s) => s.settings.typewriterScrollOnClick);
  const setTypewriterScrollOnClick = useAppStore((s) => s.setTypewriterScrollOnClick);
  const dfFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const setDfFontSize = useAppStore((s) => s.setDistractionFreeFontSize);
  const dfWidth = useAppStore((s) => s.settings.distractionFreeWidth);
  const setDfWidth = useAppStore((s) => s.setDistractionFreeWidth);
  const dfBackground = useAppStore((s) => s.settings.distractionFreeBackground);
  const setDfBackground = useAppStore((s) => s.setDistractionFreeBackground);

  const focusScopeOptions = useMemo<{ value: FocusModeScope; label: string }[]>(() => [
    { value: "sentence", label: t("settings.editor.focusScope.sentence", "Sentence") },
    { value: "paragraph", label: t("settings.editor.focusScope.paragraph", "Paragraph") },
    { value: "line", label: t("settings.editor.focusScope.line", "Line") },
  ], [t]);

  const positionOptions = [
    { value: 0.33, label: t("settings.typewriter.positionTop", "Top") },
    { value: 0.5, label: t("settings.typewriter.positionCenter", "Center") },
    { value: 0.66, label: t("settings.typewriter.positionBottom", "Bottom") },
  ];

  return (
    <div className="space-y-8">
      {/* Focus */}
      <div className="space-y-4">
        <SettingsGroupTitle>{t("settings.writingModes.focus", "Focus mode")}</SettingsGroupTitle>
        <SettingRow label={t("settings.editor.focusScope.title", "Focus scope")}>
          <SegmentedControl options={focusScopeOptions} value={focusModeScope} onChange={setFocusModeScope} />
        </SettingRow>
        <SearchableBlock
          terms={[
            t("settings.editor.focusOpacity.label", "Focus mode opacity"),
            t("settings.editor.focusOpacity.description", "How much non-active paragraphs are faded"),
          ]}
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-sm text-foreground">
                {t("settings.editor.focusOpacity.label", "Focus mode opacity")}
              </p>
              <span className="text-xs text-muted-foreground tabular-nums">
                {Math.round(focusModeOpacity * 100)}%
              </span>
            </div>
            <p className="text-caption text-muted-foreground">
              {t("settings.editor.focusOpacity.description", "How much non-active paragraphs are faded")}
            </p>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={Math.round(focusModeOpacity * 100)}
              onChange={(e) => setFocusModeOpacity(Number(e.target.value) / 100)}
              aria-label={t("settings.editor.focusOpacity.label", "Focus mode opacity")}
              aria-valuetext={`${Math.round(focusModeOpacity * 100)}%`}
              className="w-full accent-primary"
            />
          </div>
        </SearchableBlock>
      </div>

      {/* Typewriter */}
      <div className="space-y-4">
        <SettingsGroupTitle>{t("settings.tabs.typewriter", "Typewriter")}</SettingsGroupTitle>
        <SearchableBlock
          terms={[
            t("settings.typewriter.positionLabel", "Cursor position"),
            t("settings.typewriter.positionDescription", "Vertical position of the cursor while writing"),
          ]}
        >
          <div className="space-y-2">
            <div>
              <p id="typewriter-position-label" className="text-sm text-foreground">
                {t("settings.typewriter.positionLabel", "Cursor position")}
              </p>
              <p className="text-caption text-muted-foreground">
                {t("settings.typewriter.positionDescription", "Vertical position of the cursor while writing")}
              </p>
            </div>
            <div role="group" aria-labelledby="typewriter-position-label" className="flex gap-2">
              {positionOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTypewriterPosition(opt.value)}
                  aria-pressed={typewriterPosition === opt.value}
                  className={`flex-1 py-1.5 px-3 rounded-md text-xs border transition-colors ${
                    typewriterPosition === opt.value
                      ? "bg-primary border-primary text-primary-foreground font-medium"
                      : "border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </SearchableBlock>
        <SettingRow
          label={t("settings.typewriter.scrollOnClickLabel", "Center on click")}
          description={t("settings.typewriter.scrollOnClickDescription", "Center the cursor when you click in the text too")}
        >
          <Toggle checked={typewriterScrollOnClick} onChange={setTypewriterScrollOnClick} />
        </SettingRow>
      </div>

      {/* Distraction-free */}
      <div className="space-y-4">
        <SettingsGroupTitle>{t("settings.editor.distractionFree.title", "Distraction-free")}</SettingsGroupTitle>
        <SettingRow label={t("settings.editor.distractionFree.fontSize", "Text size")}>
          <NumberStepper
            value={dfFontSize}
            onChange={setDfFontSize}
            min={14}
            max={24}
            unit="px"
            decreaseLabel={t("settings.editor.decreaseFontSize")}
            increaseLabel={t("settings.editor.increaseFontSize")}
          />
        </SettingRow>

        <SearchableBlock terms={[t("settings.editor.distractionFree.width", "Column width")]}>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-sm text-foreground">{t("settings.editor.distractionFree.width", "Column width")}</p>
              <span className="text-xs text-muted-foreground tabular-nums w-12 text-right">{dfWidth}px</span>
            </div>
            <input
              type="range"
              min={520}
              max={920}
              step={10}
              value={dfWidth}
              onChange={(e) => setDfWidth(Number(e.target.value))}
              aria-label={t("settings.editor.distractionFree.width", "Column width")}
              aria-valuetext={`${dfWidth}px`}
              className="w-full accent-primary"
            />
          </div>
        </SearchableBlock>

        <SearchableBlock
          terms={[
            t("settings.experience.dfBackground", "Distraction-free background"),
            t("settings.experience.dfBackgroundDesc", "Choose a background for distraction-free mode."),
          ]}
        >
          <div className="space-y-2">
            <div>
              <p id="df-background-label" className="text-sm text-foreground">
                {t("settings.writingModes.dfBackground", "Background")}
              </p>
              <p className="text-caption text-muted-foreground">
                {t("settings.experience.dfBackgroundDesc", "Choose a background for distraction-free mode.")}
              </p>
            </div>
            <div role="group" aria-labelledby="df-background-label" className="grid grid-cols-4 gap-2">
              {DF_BACKGROUNDS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDfBackground(preset.id as DistractionFreeBackground)}
                  aria-pressed={dfBackground === preset.id}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-all ${
                    dfBackground === preset.id
                      ? "border-primary ring-2 ring-primary"
                      : "border-border hover:border-muted-foreground"
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="w-full aspect-[4/3] rounded-md"
                    style={{ background: preset.bg, border: "1px solid rgba(128,128,128,0.15)" }}
                  >
                    <div className="p-1.5 space-y-0.5">
                      <div className="h-[2px] rounded-full" style={{ background: preset.color, width: "80%", opacity: 0.5 }} />
                      <div className="h-[2px] rounded-full" style={{ background: preset.color, width: "60%", opacity: 0.3 }} />
                      <div className="h-[2px] rounded-full" style={{ background: preset.color, width: "70%", opacity: 0.2 }} />
                    </div>
                  </div>
                  <span className="text-caption text-muted-foreground text-center leading-tight">{t(preset.labelKey)}</span>
                </button>
              ))}
            </div>
          </div>
        </SearchableBlock>
      </div>
    </div>
  );
}
