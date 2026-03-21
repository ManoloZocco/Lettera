import { useAppStore } from "@/stores/app-store";
import { FONT_FAMILIES } from "@/lib/themes";
import { Minus, Plus } from "lucide-react";
import { motion } from "framer-motion";
import type { FontFamily, LineHeight, EditorWidth, ParagraphIndent } from "@/stores/app-store";

const SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors ${
        checked ? "bg-accent" : "bg-foreground/20"
      }`}
    >
      <motion.div
        animate={{ x: checked ? 18 : 2 }}
        transition={SPRING}
        className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
      />
    </button>
  );
}

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-foreground">{label}</span>
      {children}
    </div>
  );
}

const LINE_HEIGHT_OPTIONS: { value: LineHeight; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "normal", label: "Normal" },
  { value: "airy", label: "Airy" },
];

const EDITOR_WIDTH_OPTIONS: { value: EditorWidth; label: string }[] = [
  { value: "narrow", label: "Narrow" },
  { value: "normal", label: "Normal" },
  { value: "wide", label: "Wide" },
  { value: "full", label: "Full" },
];

const PARAGRAPH_INDENT_OPTIONS: { value: ParagraphIndent; label: string }[] = [
  { value: "none", label: "None" },
  { value: "first-line", label: "First line" },
];

function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex bg-foreground/5 rounded-lg p-0.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1 text-xs rounded-md transition-colors ${
            value === opt.value
              ? "bg-accent text-accent-foreground font-medium"
              : "text-foreground-secondary hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function EditorSection() {
  const settings = useAppStore((s) => s.settings);
  const setFontSize = useAppStore((s) => s.setFontSize);
  const setFontFamily = useAppStore((s) => s.setFontFamily);
  const setLineHeight = useAppStore((s) => s.setLineHeight);
  const setEditorWidth = useAppStore((s) => s.setEditorWidth);
  const setParagraphIndent = useAppStore((s) => s.setParagraphIndent);
  const setSpellcheck = useAppStore((s) => s.setSpellcheck);
  const setSmartTypography = useAppStore((s) => s.setSmartTypography);
  const setAutoCloseBrackets = useAppStore((s) => s.setAutoCloseBrackets);

  return (
    <div className="space-y-4">
      {/* Font family */}
      <SettingRow label="Font family">
        <select
          value={settings.fontFamily}
          onChange={(e) => setFontFamily(e.target.value as FontFamily)}
          className="text-sm bg-foreground/5 border border-border rounded-lg px-3 py-1.5 text-foreground"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </SettingRow>

      {/* Font size */}
      <SettingRow label="Font size">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFontSize(settings.fontSize - 1)}
            className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary"
            aria-label="Decrease font size"
          >
            <Minus size={14} />
          </button>
          <span className="text-sm text-foreground tabular-nums w-8 text-center">
            {settings.fontSize}
          </span>
          <button
            onClick={() => setFontSize(settings.fontSize + 1)}
            className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary"
            aria-label="Increase font size"
          >
            <Plus size={14} />
          </button>
        </div>
      </SettingRow>

      {/* Line height */}
      <SettingRow label="Line height">
        <SegmentedControl
          options={LINE_HEIGHT_OPTIONS}
          value={settings.lineHeight}
          onChange={setLineHeight}
        />
      </SettingRow>

      {/* Editor width */}
      <SettingRow label="Editor width">
        <SegmentedControl
          options={EDITOR_WIDTH_OPTIONS}
          value={settings.editorWidth}
          onChange={setEditorWidth}
        />
      </SettingRow>

      {/* Paragraph indent */}
      <SettingRow label="Paragraph indent">
        <SegmentedControl
          options={PARAGRAPH_INDENT_OPTIONS}
          value={settings.paragraphIndent}
          onChange={setParagraphIndent}
        />
      </SettingRow>

      {/* Toggles */}
      <SettingRow label="Spellcheck">
        <Toggle checked={settings.spellcheck} onChange={setSpellcheck} />
      </SettingRow>

      <SettingRow label="Smart typography">
        <Toggle checked={settings.smartTypography} onChange={setSmartTypography} />
      </SettingRow>

      <SettingRow label="Auto-close brackets">
        <Toggle checked={settings.autoCloseBrackets} onChange={setAutoCloseBrackets} />
      </SettingRow>
    </div>
  );
}
