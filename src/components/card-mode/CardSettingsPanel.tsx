import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import {
  ChevronDown,
  ChevronRight,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Plus,
  Trash2,
  Download,
  Minus,
  RotateCcw,
  Save,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  CardSettings,
  AspectRatio,
  SpacingLevel,
  TextAlignment,
  GradientDirection,
  PageNumberFormat,
  PageNumberPosition,
  ExportFormat,
  ExportResolution,
  ExportOptions,
} from "./types";
import { DEFAULT_MARGINS, BACKGROUND_PRESETS } from "./types";

// ── Helpers ──────────────────────────────────────────────

const SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

const ASPECT_RATIOS: AspectRatio[] = ["1:1", "3:4", "4:5", "9:16"];
const FONT_OPTIONS = ["Inter", "Literata", "JetBrains Mono"];

const GRADIENT_DIRECTIONS: { value: GradientDirection; label: string }[] = [
  { value: "to top", label: "\u2191" },
  { value: "to top-right", label: "\u2197" },
  { value: "to right", label: "\u2192" },
  { value: "to bottom-right", label: "\u2198" },
  { value: "to bottom", label: "\u2193" },
  { value: "to bottom-left", label: "\u2199" },
  { value: "to left", label: "\u2190" },
  { value: "to top-left", label: "\u2196" },
];

const PAGE_NUMBER_POSITIONS: { value: PageNumberPosition; label: string }[] = [
  { value: "top-left", label: "\u2196" },
  { value: "top-right", label: "\u2197" },
  { value: "bottom-left", label: "\u2199" },
  { value: "bottom-right", label: "\u2198" },
];

// ── Collapsible Section ──────────────────────────────────

function Section({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/50 last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 w-full px-3 py-2 text-xs font-semibold text-foreground hover:bg-foreground/5 transition-colors"
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        {title}
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

// ── Inline Toggle Switch ─────────────────────────────────

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative w-8 h-[18px] rounded-full transition-colors shrink-0",
        checked ? "bg-accent" : "bg-foreground/20"
      )}
    >
      <motion.div
        animate={{ x: checked ? 14 : 2 }}
        transition={SPRING}
        className="absolute top-[3px] w-3 h-3 rounded-full bg-white shadow-sm"
      />
    </button>
  );
}

// ── Compact Label Row ────────────────────────────────────

function Label({
  text,
  children,
}: {
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground shrink-0">{text}</span>
      {children}
    </div>
  );
}

// ── Number Input with +/- ────────────────────────────────

function NumberStepper({
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => onChange(Math.max(min, value - step))}
        className="p-0.5 rounded hover:bg-foreground/10 transition-colors text-muted-foreground"
      >
        <Minus size={12} />
      </button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const n = parseInt(e.target.value);
          if (!isNaN(n)) onChange(Math.max(min, Math.min(max, n)));
        }}
        className="w-10 text-center text-xs bg-foreground/5 border border-border rounded px-1 py-0.5 text-foreground tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        onClick={() => onChange(Math.min(max, value + step))}
        className="p-0.5 rounded hover:bg-foreground/10 transition-colors text-muted-foreground"
      >
        <Plus size={12} />
      </button>
    </div>
  );
}

// ── Font Dropdown ────────────────────────────────────────

function FontSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="text-xs bg-foreground/5 border border-border rounded px-2 py-1 text-foreground w-full"
    >
      {FONT_OPTIONS.map((f) => (
        <option key={f} value={f}>
          {f}
        </option>
      ))}
    </select>
  );
}

// ═══════════════════════════════════════════════════════════
// Main Panel
// ═══════════════════════════════════════════════════════════

export function CardSettingsPanel() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.activeCardSettings);
  const setSettings = useAppStore((s) => s.setActiveCardSettings);
  const cardPresets = useAppStore((s) => s.cardPresets);
  const addCardPreset = useAppStore((s) => s.addCardPreset);
  const removeCardPreset = useAppStore((s) => s.removeCardPreset);

  // Preset save UI state
  const [presetName, setPresetName] = useState("");
  const [showPresetInput, setShowPresetInput] = useState(false);

  // Export options (local state until CardExport is wired)
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: "png",
    resolution: "2x",
    scope: "current",
    zip: false,
    jpegQuality: 0.9,
  });

  // Patch helper — merges partial updates into activeCardSettings
  const patch = useCallback(
    (updates: Partial<CardSettings>) => {
      if (!settings) return;
      setSettings({ ...settings, ...updates });
    },
    [settings, setSettings]
  );

  if (!settings) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        {t("cardSettings.noSettings", "No card settings active")}
      </div>
    );
  }

  // ── Section 1: Canvas ────────────────────────────────────

  const canvasSection = (
    <Section title={t("cardSettings.canvas", "Canvas")} defaultOpen>
      {/* Aspect Ratio */}
      <Label text={t("cardSettings.aspectRatio", "Aspect ratio")}>
        <div className="flex gap-1">
          {ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio}
              onClick={() =>
                patch({
                  aspectRatio: ratio,
                  safeMargins: DEFAULT_MARGINS[ratio],
                })
              }
              className={cn(
                "px-2 py-0.5 text-[10px] rounded transition-colors",
                settings.aspectRatio === ratio
                  ? "bg-accent text-accent-foreground font-medium"
                  : "bg-foreground/5 text-muted-foreground hover:text-foreground"
              )}
            >
              {ratio}
            </button>
          ))}
        </div>
      </Label>

      {/* Background Color */}
      <Label text={t("cardSettings.background", "Background")} />
      <div className="flex flex-wrap gap-1.5 items-center">
        {BACKGROUND_PRESETS.map((preset) => (
          <button
            key={preset.color}
            onClick={() =>
              patch({
                background: { ...settings.background, color: preset.color },
              })
            }
            title={preset.name}
            className={cn(
              "w-5 h-5 rounded-full border-2 transition-all shrink-0",
              settings.background.type === "solid" &&
                settings.background.color === preset.color
                ? "border-accent scale-110"
                : "border-border hover:border-foreground/30"
            )}
            style={{ backgroundColor: preset.color }}
          />
        ))}
        <input
          type="color"
          value={settings.background.color}
          onChange={(e) =>
            patch({
              background: { ...settings.background, color: e.target.value },
            })
          }
          className="w-5 h-5 rounded-full cursor-pointer border border-border shrink-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-none"
        />
      </div>

      {/* Gradient Toggle */}
      <Label text={t("cardSettings.gradient", "Gradient")}>
        <Toggle
          checked={settings.background.type === "gradient"}
          onChange={(on) => {
            if (on) {
              patch({
                background: {
                  type: "gradient",
                  color: settings.background.color,
                  gradient: settings.background.gradient ?? {
                    from: settings.background.color,
                    to: "#000000",
                    direction: "to bottom",
                  },
                },
              });
            } else {
              patch({
                background: {
                  type: "solid",
                  color: settings.background.color,
                },
              });
            }
          }}
        />
      </Label>

      {/* Gradient controls */}
      {settings.background.type === "gradient" && settings.background.gradient && (
        <div className="space-y-2 pl-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground w-8">
              {t("cardSettings.from", "From")}
            </span>
            <input
              type="color"
              value={settings.background.gradient.from}
              onChange={(e) =>
                patch({
                  background: {
                    ...settings.background,
                    gradient: {
                      ...settings.background.gradient!,
                      from: e.target.value,
                    },
                  },
                })
              }
              className="w-6 h-6 rounded cursor-pointer border border-border [&::-webkit-color-swatch-wrapper]:p-0.5 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border-none"
            />
            <span className="text-[10px] text-muted-foreground w-5">
              {t("cardSettings.to", "To")}
            </span>
            <input
              type="color"
              value={settings.background.gradient.to}
              onChange={(e) =>
                patch({
                  background: {
                    ...settings.background,
                    gradient: {
                      ...settings.background.gradient!,
                      to: e.target.value,
                    },
                  },
                })
              }
              className="w-6 h-6 rounded cursor-pointer border border-border [&::-webkit-color-swatch-wrapper]:p-0.5 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border-none"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {GRADIENT_DIRECTIONS.map((dir) => (
              <button
                key={dir.value}
                onClick={() =>
                  patch({
                    background: {
                      ...settings.background,
                      gradient: {
                        ...settings.background.gradient!,
                        direction: dir.value,
                      },
                    },
                  })
                }
                className={cn(
                  "w-6 h-6 text-[11px] rounded flex items-center justify-center transition-colors",
                  settings.background.gradient?.direction === dir.value
                    ? "bg-accent text-accent-foreground"
                    : "bg-foreground/5 text-muted-foreground hover:text-foreground"
                )}
              >
                {dir.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </Section>
  );

  // ── Section 2: Typography ────────────────────────────────

  const spacingOptions: { value: SpacingLevel; label: string }[] = [
    { value: "compact", label: t("cardSettings.compact", "Compact") },
    { value: "normal", label: t("cardSettings.normal", "Normal") },
    { value: "wide", label: t("cardSettings.wide", "Wide") },
  ];

  const alignmentOptions: {
    value: TextAlignment;
    icon: React.ElementType;
  }[] = [
    { value: "left", icon: AlignLeft },
    { value: "center", icon: AlignCenter },
    { value: "right", icon: AlignRight },
    { value: "justify", icon: AlignJustify },
  ];

  const typographySection = (
    <Section title={t("cardSettings.typography", "Typography")} defaultOpen>
      {/* Font Size */}
      <Label text={t("cardSettings.fontSize", "Font size")}>
        <NumberStepper
          value={settings.fontSize}
          onChange={(v) => patch({ fontSize: v })}
          min={7}
          max={48}
        />
      </Label>

      {/* Min Font Size */}
      <Label text={t("cardSettings.minFontSize", "Min font size")}>
        <NumberStepper
          value={settings.fontSizeMin}
          onChange={(v) => patch({ fontSizeMin: v })}
          min={5}
          max={settings.fontSize}
        />
      </Label>

      {/* Font selectors */}
      <Label text={t("cardSettings.titleFont", "Title font")} />
      <FontSelect
        value={settings.fonts.title}
        onChange={(v) => patch({ fonts: { ...settings.fonts, title: v } })}
      />

      <Label text={t("cardSettings.bodyFont", "Body font")} />
      <FontSelect
        value={settings.fonts.body}
        onChange={(v) => patch({ fonts: { ...settings.fonts, body: v } })}
      />

      <Label text={t("cardSettings.footerFont", "Footer font")} />
      <FontSelect
        value={settings.fonts.footer}
        onChange={(v) => patch({ fonts: { ...settings.fonts, footer: v } })}
      />

      {/* Line height */}
      <Label text={t("cardSettings.lineHeight", "Line height")} />
      <div className="flex bg-foreground/5 rounded-lg p-0.5">
        {spacingOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() =>
              patch({
                spacing: { ...settings.spacing, lineHeight: opt.value },
              })
            }
            className={cn(
              "flex-1 px-2 py-0.5 text-[10px] rounded-md transition-colors",
              settings.spacing.lineHeight === opt.value
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Paragraph gap */}
      <Label text={t("cardSettings.paragraphGap", "Paragraph gap")} />
      <div className="flex bg-foreground/5 rounded-lg p-0.5">
        {spacingOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() =>
              patch({
                spacing: { ...settings.spacing, paragraphGap: opt.value },
              })
            }
            className={cn(
              "flex-1 px-2 py-0.5 text-[10px] rounded-md transition-colors",
              settings.spacing.paragraphGap === opt.value
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Alignment */}
      <Label text={t("cardSettings.alignment", "Alignment")} />
      <div className="flex gap-1">
        {alignmentOptions.map(({ value, icon: Icon }) => (
          <button
            key={value}
            onClick={() => patch({ alignment: value })}
            className={cn(
              "p-1.5 rounded transition-colors",
              settings.alignment === value
                ? "bg-accent text-accent-foreground"
                : "bg-foreground/5 text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon size={14} />
          </button>
        ))}
      </div>
    </Section>
  );

  // ── Section 3: Elements ──────────────────────────────────

  const elementsSection = (
    <Section title={t("cardSettings.elements", "Elements")} defaultOpen={false}>
      {/* Header */}
      <Label text={t("cardSettings.header", "Header")}>
        <Toggle
          checked={settings.header.enabled}
          onChange={(v) =>
            patch({ header: { ...settings.header, enabled: v } })
          }
        />
      </Label>
      {settings.header.enabled && (
        <div className="space-y-1.5 pl-1">
          <input
            type="text"
            value={settings.header.text}
            onChange={(e) =>
              patch({ header: { ...settings.header, text: e.target.value } })
            }
            placeholder={t("cardSettings.headerPlaceholder", "Header text...")}
            className="w-full text-xs bg-foreground/5 border border-border rounded px-2 py-1 text-foreground placeholder:text-muted-foreground/50"
          />
          <FontSelect
            value={settings.header.font}
            onChange={(v) =>
              patch({ header: { ...settings.header, font: v } })
            }
          />
        </div>
      )}

      {/* Footer */}
      <Label text={t("cardSettings.footer", "Footer")}>
        <Toggle
          checked={settings.footer.enabled}
          onChange={(v) =>
            patch({ footer: { ...settings.footer, enabled: v } })
          }
        />
      </Label>
      {settings.footer.enabled && (
        <div className="space-y-1.5 pl-1">
          <input
            type="text"
            value={settings.footer.text}
            onChange={(e) =>
              patch({ footer: { ...settings.footer, text: e.target.value } })
            }
            placeholder={t("cardSettings.footerPlaceholder", "Footer text...")}
            className="w-full text-xs bg-foreground/5 border border-border rounded px-2 py-1 text-foreground placeholder:text-muted-foreground/50"
          />
          <FontSelect
            value={settings.footer.font}
            onChange={(v) =>
              patch({ footer: { ...settings.footer, font: v } })
            }
          />
        </div>
      )}

      {/* Page numbers */}
      <Label text={t("cardSettings.pageNumbers", "Page numbers")}>
        <Toggle
          checked={settings.pageNumber.enabled}
          onChange={(v) =>
            patch({ pageNumber: { ...settings.pageNumber, enabled: v } })
          }
        />
      </Label>
      {settings.pageNumber.enabled && (
        <div className="space-y-2 pl-1">
          {/* Format */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground">
              {t("cardSettings.format", "Format")}
            </span>
            <div className="flex bg-foreground/5 rounded p-0.5">
              {(
                [
                  { value: "current" as PageNumberFormat, label: "3" },
                  { value: "current/total" as PageNumberFormat, label: "3/7" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() =>
                    patch({
                      pageNumber: {
                        ...settings.pageNumber,
                        format: opt.value,
                      },
                    })
                  }
                  className={cn(
                    "px-2 py-0.5 text-[10px] rounded transition-colors",
                    settings.pageNumber.format === opt.value
                      ? "bg-accent text-accent-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Position */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground">
              {t("cardSettings.position", "Position")}
            </span>
            <div className="grid grid-cols-4 gap-1">
              {PAGE_NUMBER_POSITIONS.map((pos) => (
                <button
                  key={pos.value}
                  onClick={() =>
                    patch({
                      pageNumber: {
                        ...settings.pageNumber,
                        position: pos.value,
                      },
                    })
                  }
                  className={cn(
                    "w-6 h-6 text-[11px] rounded flex items-center justify-center transition-colors",
                    settings.pageNumber.position === pos.value
                      ? "bg-accent text-accent-foreground"
                      : "bg-foreground/5 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Section>
  );

  // ── Section 4: Margins ───────────────────────────────────

  const marginFields: { key: keyof typeof settings.safeMargins; label: string }[] = [
    { key: "top", label: t("cardSettings.top", "Top") },
    { key: "bottom", label: t("cardSettings.bottom", "Bottom") },
    { key: "left", label: t("cardSettings.left", "Left") },
    { key: "right", label: t("cardSettings.right", "Right") },
  ];

  const marginsSection = (
    <Section title={t("cardSettings.margins", "Margins")} defaultOpen={false}>
      <div className="grid grid-cols-2 gap-2">
        {marginFields.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground w-10 shrink-0">
              {label}
            </span>
            <input
              type="number"
              value={settings.safeMargins[key]}
              min={0}
              max={500}
              onChange={(e) => {
                const n = parseInt(e.target.value);
                if (!isNaN(n))
                  patch({
                    safeMargins: {
                      ...settings.safeMargins,
                      [key]: Math.max(0, Math.min(500, n)),
                    },
                  });
              }}
              className="w-full text-xs bg-foreground/5 border border-border rounded px-2 py-0.5 text-foreground tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </div>
        ))}
      </div>
      <button
        onClick={() =>
          patch({ safeMargins: DEFAULT_MARGINS[settings.aspectRatio] })
        }
        className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors mt-1"
      >
        <RotateCcw size={10} />
        {t("cardSettings.resetDefaults", "Reset to defaults")}
      </button>
    </Section>
  );

  // ── Section 5: Presets ───────────────────────────────────

  const handleSavePreset = () => {
    const name = presetName.trim();
    if (!name) return;
    const { cardMode: _, ...rest } = settings;
    addCardPreset({
      id: crypto.randomUUID(),
      name,
      settings: rest,
    });
    setPresetName("");
    setShowPresetInput(false);
  };

  const handleLoadPreset = (presetSettings: Omit<CardSettings, "cardMode">) => {
    setSettings({ ...presetSettings, cardMode: true });
  };

  const presetsSection = (
    <Section title={t("cardSettings.presets", "Presets")} defaultOpen={false}>
      {/* Save button / inline input */}
      {showPresetInput ? (
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSavePreset();
              if (e.key === "Escape") setShowPresetInput(false);
            }}
            placeholder={t("cardSettings.presetName", "Preset name...")}
            className="flex-1 text-xs bg-foreground/5 border border-border rounded px-2 py-1 text-foreground placeholder:text-muted-foreground/50"
            autoFocus
          />
          <button
            onClick={handleSavePreset}
            disabled={!presetName.trim()}
            className="p-1 rounded hover:bg-foreground/10 transition-colors text-accent disabled:opacity-30"
          >
            <Check size={14} />
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowPresetInput(true)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Save size={12} />
          {t("cardSettings.savePreset", "Save as preset")}
        </button>
      )}

      {/* Preset list */}
      {cardPresets.length === 0 ? (
        <p className="text-[10px] text-muted-foreground/60 italic">
          {t("cardSettings.noPresets", "No saved presets")}
        </p>
      ) : (
        <div className="space-y-1">
          {cardPresets.map((preset) => (
            <div
              key={preset.id}
              className="flex items-center justify-between gap-1 group"
            >
              <span className="text-xs text-foreground truncate flex-1">
                {preset.name}
              </span>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => handleLoadPreset(preset.settings)}
                  className="p-1 rounded hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
                  title={t("cardSettings.loadPreset", "Load")}
                >
                  <Download size={12} />
                </button>
                <button
                  onClick={() => removeCardPreset(preset.id)}
                  className="p-1 rounded hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-destructive"
                  title={t("cardSettings.deletePreset", "Delete")}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  );

  // ── Section 6: Export ────────────────────────────────────

  const exportSection = (
    <Section title={t("cardSettings.export", "Export")} defaultOpen={false}>
      {/* Format */}
      <Label text={t("cardSettings.exportFormat", "Format")}>
        <div className="flex bg-foreground/5 rounded p-0.5">
          {(["png", "jpeg"] as ExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              onClick={() =>
                setExportOptions((o) => ({ ...o, format: fmt }))
              }
              className={cn(
                "px-2.5 py-0.5 text-[10px] rounded transition-colors uppercase",
                exportOptions.format === fmt
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {fmt}
            </button>
          ))}
        </div>
      </Label>

      {/* JPEG Quality */}
      {exportOptions.format === "jpeg" && (
        <Label text={t("cardSettings.quality", "Quality")}>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.1}
              value={exportOptions.jpegQuality}
              onChange={(e) =>
                setExportOptions((o) => ({
                  ...o,
                  jpegQuality: parseFloat(e.target.value),
                }))
              }
              className="w-20 h-1 accent-accent"
            />
            <span className="text-[10px] text-muted-foreground tabular-nums w-6 text-right">
              {Math.round(exportOptions.jpegQuality * 100)}%
            </span>
          </div>
        </Label>
      )}

      {/* Resolution */}
      <Label text={t("cardSettings.resolution", "Resolution")}>
        <div className="flex bg-foreground/5 rounded p-0.5">
          {(["1x", "2x"] as ExportResolution[]).map((res) => (
            <button
              key={res}
              onClick={() =>
                setExportOptions((o) => ({ ...o, resolution: res }))
              }
              className={cn(
                "px-2.5 py-0.5 text-[10px] rounded transition-colors",
                exportOptions.resolution === res
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {res}
            </button>
          ))}
        </div>
      </Label>

      {/* Scope */}
      <Label text={t("cardSettings.scope", "Scope")}>
        <div className="flex bg-foreground/5 rounded p-0.5">
          {(
            [
              { value: "current" as const, label: t("cardSettings.current", "Current") },
              { value: "all" as const, label: t("cardSettings.all", "All") },
            ]
          ).map((opt) => (
            <button
              key={opt.value}
              onClick={() =>
                setExportOptions((o) => ({ ...o, scope: opt.value }))
              }
              className={cn(
                "px-2.5 py-0.5 text-[10px] rounded transition-colors",
                exportOptions.scope === opt.value
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Label>

      {/* ZIP option (only when scope is "all") */}
      {exportOptions.scope === "all" && (
        <Label text={t("cardSettings.zip", "ZIP archive")}>
          <button
            onClick={() =>
              setExportOptions((o) => ({ ...o, zip: !o.zip }))
            }
            className={cn(
              "w-4 h-4 rounded border transition-colors flex items-center justify-center",
              exportOptions.zip
                ? "bg-accent border-accent"
                : "border-border bg-foreground/5"
            )}
          >
            {exportOptions.zip && (
              <Check size={10} className="text-accent-foreground" />
            )}
          </button>
        </Label>
      )}

      {/* Export button */}
      <button
        onClick={() => {
          console.log("Export", exportOptions);
        }}
        className="w-full flex items-center justify-center gap-1.5 mt-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-accent text-accent-foreground hover:bg-accent/90 transition-colors"
      >
        <Download size={14} />
        {t("cardSettings.exportButton", "Export")}
      </button>
    </Section>
  );

  // ── Render ───────────────────────────────────────────────

  return (
    <div className="flex-1 overflow-y-auto scrollbar-auto-hide">
      {canvasSection}
      {typographySection}
      {elementsSection}
      {marginsSection}
      {presetsSection}
      {exportSection}
    </div>
  );
}
