import { useMemo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { FONT_FAMILIES } from "@/lib/themes";
import { Minus, Plus } from "lucide-react";
import type { FontFamily, LineHeight, EditorWidth, ParagraphIndent } from "@/stores/app-store";
import { Toggle, SettingRow, SegmentedControl } from "../shared";
import { Select } from "@/components/ui/Select";
import { listSystemFontFamilies } from "@/lib/tauri";

export function EditorSection() {
  const { t } = useTranslation();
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
  const mermaidSplitView = useAppStore((s) => s.settings.mermaidSplitView);
  const setMermaidSplitView = useAppStore((s) => s.setMermaidSplitView);
  const focusModeOpacity = useAppStore((s) => s.settings.focusModeOpacity);
  const setFocusModeOpacity = useAppStore((s) => s.setFocusModeOpacity);

  const [systemFontOptions, setSystemFontOptions] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    let cancelled = false;
    listSystemFontFamilies()
      .then((names) => {
        if (cancelled) return;
        setSystemFontOptions(
          names.map((name) => ({
            value: `os:${name}`,
            label: name,
          }))
        );
      })
      .catch(() => {
        if (!cancelled) setSystemFontOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fontSelectOptions = useMemo(
    () => [
      ...FONT_FAMILIES.map((f) => ({
        value: f.id,
        label: f.labelKey ? t(f.labelKey) : f.label,
      })),
      ...systemFontOptions,
    ],
    [t, systemFontOptions]
  );

  const lineHeightOptions = useMemo<{ value: LineHeight; label: string }[]>(() => [
    { value: "compact", label: t("settings.editor.compact") },
    { value: "normal", label: t("settings.editor.normal") },
    { value: "airy", label: t("settings.editor.airy") },
  ], [t]);

  const editorWidthOptions = useMemo<{ value: EditorWidth; label: string }[]>(() => [
    { value: "narrow", label: t("settings.editor.narrow") },
    { value: "normal", label: t("settings.editor.normal") },
    { value: "wide", label: t("settings.editor.wide") },
    { value: "full", label: t("settings.editor.full") },
  ], [t]);

  const paragraphIndentOptions = useMemo<{ value: ParagraphIndent; label: string }[]>(() => [
    { value: "none", label: t("settings.editor.none") },
    { value: "first-line", label: t("settings.editor.firstLine") },
  ], [t]);

  return (
    <div className="space-y-4">
      {/* Font family */}
      <SettingRow label={t("settings.editor.fontFamily")}>
        <div className="w-64 max-w-[min(100%,20rem)]">
          <Select
            value={fontFamily}
            onChange={(val) => setFontFamily(val as FontFamily)}
            options={fontSelectOptions}
          />
        </div>
      </SettingRow>

      {/* Font size */}
      <SettingRow label={t("settings.editor.fontSize")}>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFontSize(fontSize - 1)}
            className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground"
            aria-label={t("settings.editor.decreaseFontSize")}
          >
            <Minus size={14} />
          </button>
          <span className="text-sm text-foreground tabular-nums w-8 text-center">
            {fontSize}
          </span>
          <button
            onClick={() => setFontSize(fontSize + 1)}
            className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground"
            aria-label={t("settings.editor.increaseFontSize")}
          >
            <Plus size={14} />
          </button>
        </div>
      </SettingRow>

      {/* Line height */}
      <SettingRow label={t("settings.editor.lineHeight")}>
        <SegmentedControl
          options={lineHeightOptions}
          value={lineHeight}
          onChange={setLineHeight}
        />
      </SettingRow>

      {/* Editor width */}
      <SettingRow label={t("settings.editor.editorWidth")}>
        <SegmentedControl
          options={editorWidthOptions}
          value={editorWidth}
          onChange={setEditorWidth}
        />
      </SettingRow>

      {/* Paragraph indent */}
      <SettingRow label={t("settings.editor.paragraphIndent")}>
        <SegmentedControl
          options={paragraphIndentOptions}
          value={paragraphIndent}
          onChange={setParagraphIndent}
        />
      </SettingRow>

      {/* Toggles */}
      <SettingRow label={t("settings.editor.spellcheck")}>
        <Toggle checked={spellcheck} onChange={setSpellcheck} />
      </SettingRow>

      <SettingRow label={t("settings.editor.smartTypography")}>
        <Toggle checked={smartTypography} onChange={setSmartTypography} />
      </SettingRow>

      <SettingRow label={t("settings.editor.autoCloseBrackets")}>
        <Toggle checked={autoCloseBrackets} onChange={setAutoCloseBrackets} />
      </SettingRow>

      <SettingRow label={t("settings.editor.mermaidSplitView")}>
        <Toggle checked={mermaidSplitView} onChange={setMermaidSplitView} />
      </SettingRow>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Opacità modalità concentrazione</p>
          <span className="text-xs text-muted-foreground">{Math.round(focusModeOpacity * 100)}%</span>
        </div>
        <p className="text-xs text-muted-foreground">Quanto sbiadire i paragrafi non attivi</p>
        <input
          type="range"
          min={0}
          max={80}
          step={5}
          value={Math.round(focusModeOpacity * 100)}
          onChange={(e) => setFocusModeOpacity(Number(e.target.value) / 100)}
          className="w-full accent-primary"
        />
      </div>
    </div>
  );
}
