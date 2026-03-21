import { useAppStore } from "@/stores/app-store";
import { FONT_FAMILIES } from "@/lib/themes";
import { Minus, Plus } from "lucide-react";
import type { FontFamily, LineHeight, EditorWidth, ParagraphIndent } from "@/stores/app-store";
import { Toggle, SettingRow, SegmentedControl } from "../shared";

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

export function EditorSection() {
  const fontFamily = useAppStore((s) => s.settings.fontFamily);
  const fontSize = useAppStore((s) => s.settings.fontSize);
  const lineHeight = useAppStore((s) => s.settings.lineHeight);
  const editorWidth = useAppStore((s) => s.settings.editorWidth);
  const paragraphIndent = useAppStore((s) => s.settings.paragraphIndent);
  const spellcheck = useAppStore((s) => s.settings.spellcheck);
  const smartTypography = useAppStore((s) => s.settings.smartTypography);
  const autoCloseBrackets = useAppStore((s) => s.settings.autoCloseBrackets);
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
          value={fontFamily}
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
            onClick={() => setFontSize(fontSize - 1)}
            className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary"
            aria-label="Decrease font size"
          >
            <Minus size={14} />
          </button>
          <span className="text-sm text-foreground tabular-nums w-8 text-center">
            {fontSize}
          </span>
          <button
            onClick={() => setFontSize(fontSize + 1)}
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
          value={lineHeight}
          onChange={setLineHeight}
        />
      </SettingRow>

      {/* Editor width */}
      <SettingRow label="Editor width">
        <SegmentedControl
          options={EDITOR_WIDTH_OPTIONS}
          value={editorWidth}
          onChange={setEditorWidth}
        />
      </SettingRow>

      {/* Paragraph indent */}
      <SettingRow label="Paragraph indent">
        <SegmentedControl
          options={PARAGRAPH_INDENT_OPTIONS}
          value={paragraphIndent}
          onChange={setParagraphIndent}
        />
      </SettingRow>

      {/* Toggles */}
      <SettingRow label="Spellcheck">
        <Toggle checked={spellcheck} onChange={setSpellcheck} />
      </SettingRow>

      <SettingRow label="Smart typography">
        <Toggle checked={smartTypography} onChange={setSmartTypography} />
      </SettingRow>

      <SettingRow label="Auto-close brackets">
        <Toggle checked={autoCloseBrackets} onChange={setAutoCloseBrackets} />
      </SettingRow>
    </div>
  );
}
