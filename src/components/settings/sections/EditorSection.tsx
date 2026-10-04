import { useMemo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { FONT_FAMILIES, resolveEditorFontCss } from "@/lib/themes";
import { RotateCcw } from "lucide-react";
import type {
  FontFamily,
  LineHeight,
  EditorWidth,
  ParagraphIndent,
} from "@/stores/app-store";
import { SettingRow, SearchableBlock } from "../shared";
import { Toggle } from "@/components/ui/Toggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NumberStepper } from "@/components/ui/NumberStepper";
import { Select } from "@/components/ui/Select";
import { listSystemFontFamilies } from "@/lib/tauri";
import { Button } from "@/components/ui/Button";

export function EditorSection() {
  const { t } = useTranslation();
  const fontFamily = useAppStore((s) => s.settings.fontFamily);
  const fontSize = useAppStore((s) => s.settings.fontSize);
  const editorZoom = useAppStore((s) => s.settings.editorZoom);
  const lineHeight = useAppStore((s) => s.settings.lineHeight);
  const headingSpacing = useAppStore((s) => s.settings.headingSpacing);
  const paragraphSpacing = useAppStore((s) => s.settings.paragraphSpacing);
  const listSpacing = useAppStore((s) => s.settings.listSpacing);
  const listItemSpacing = useAppStore((s) => s.settings.listItemSpacing);
  const editorWidth = useAppStore((s) => s.settings.editorWidth);
  const paragraphIndent = useAppStore((s) => s.settings.paragraphIndent);
  const spellcheck = useAppStore((s) => s.settings.spellcheck);
  const smartTypography = useAppStore((s) => s.settings.smartTypography);
  const autoCloseBrackets = useAppStore((s) => s.settings.autoCloseBrackets);
  const setFontSize = useAppStore((s) => s.setFontSize);
  const setEditorZoom = useAppStore((s) => s.setEditorZoom);
  const resetEditorZoom = useAppStore((s) => s.resetEditorZoom);
  const setFontFamily = useAppStore((s) => s.setFontFamily);
  const setLineHeight = useAppStore((s) => s.setLineHeight);
  const setHeadingSpacing = useAppStore((s) => s.setHeadingSpacing);
  const setParagraphSpacing = useAppStore((s) => s.setParagraphSpacing);
  const setListSpacing = useAppStore((s) => s.setListSpacing);
  const setListItemSpacing = useAppStore((s) => s.setListItemSpacing);
  const setEditorWidth = useAppStore((s) => s.setEditorWidth);
  const setParagraphIndent = useAppStore((s) => s.setParagraphIndent);
  const setSpellcheck = useAppStore((s) => s.setSpellcheck);
  const setSmartTypography = useAppStore((s) => s.setSmartTypography);
  const setAutoCloseBrackets = useAppStore((s) => s.setAutoCloseBrackets);
  const thesaurusAdaptForm = useAppStore((s) => s.settings.thesaurusAdaptForm);
  const setThesaurusAdaptForm = useAppStore((s) => s.setThesaurusAdaptForm);
  const mermaidSplitView = useAppStore((s) => s.settings.mermaidSplitView);
  const setMermaidSplitView = useAppStore((s) => s.setMermaidSplitView);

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
    <div className="space-y-5">
      {/* Font family + preview */}
      <SearchableBlock terms={[t("settings.editor.fontFamily")]}>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <span id="editor-font-family-label" className="text-sm text-foreground">
              {t("settings.editor.fontFamily")}
            </span>
            <div className="w-64 max-w-[min(100%,20rem)]">
              <Select
                labelledBy="editor-font-family-label"
                value={fontFamily}
                onChange={(val) => setFontFamily(val as FontFamily)}
                options={fontSelectOptions}
              />
            </div>
          </div>
          <div
            aria-hidden="true"
            className="mt-1 p-3 rounded-md border border-border bg-foreground/[0.02] text-sm text-foreground"
            style={{
              fontFamily: resolveEditorFontCss(fontFamily),
              fontSize: `${Math.round(fontSize * editorZoom * 10) / 10}px`,
            }}
          >
            Aa Bb Cc 1,2,3 — {t("settings.editor.fontPreview", "The quick brown fox jumps over the lazy dog")}
          </div>
        </div>
      </SearchableBlock>

      {/* Font size */}
      <SettingRow
        label={t("settings.editor.fontSize")}
        description={t(
          "settings.editor.fontSizeDesc",
          "Base size of text in the editor.",
        )}
      >
        <NumberStepper
          value={fontSize}
          onChange={setFontSize}
          min={12}
          max={28}
          decreaseLabel={t("settings.editor.decreaseFontSize")}
          increaseLabel={t("settings.editor.increaseFontSize")}
        />
      </SettingRow>

      <SearchableBlock
        terms={[
          t("settings.editor.editorZoom", "Editor zoom"),
          t("settings.editor.editorZoomDesc", "Only changes the size shown in the editor."),
          t("settings.editor.resetZoom", "Reset zoom"),
        ]}
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-foreground">
                {t("settings.editor.editorZoom", "Editor zoom")}
              </p>
              <p className="text-caption text-muted-foreground">
                {t(
                  "settings.editor.editorZoomDesc",
                  "Only changes the size shown in the editor.",
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                role="status"
                className="text-xs text-muted-foreground tabular-nums w-11 text-right"
              >
                {Math.round(editorZoom * 100)}%
              </span>
              <Button variant="ghost" size="icon"
                onClick={resetEditorZoom}
                aria-label={t("settings.editor.resetZoom", "Reset zoom")}
                title={t("settings.editor.resetZoom", "Reset zoom")}
              >
                <RotateCcw size={14} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <input
            type="range"
            min={75}
            max={150}
            step={5}
            value={Math.round(editorZoom * 100)}
            onChange={(e) => setEditorZoom(Number(e.target.value) / 100)}
            aria-label={t("settings.editor.editorZoom", "Editor zoom")}
            aria-valuetext={`${Math.round(editorZoom * 100)}%`}
            className="w-full accent-primary"
          />
        </div>
      </SearchableBlock>

      <SettingRow label={t("settings.editor.lineHeight")}>
        <SegmentedControl options={lineHeightOptions} value={lineHeight} onChange={setLineHeight} />
      </SettingRow>

      <SettingRow label={t("settings.editor.headingSpacing")}>
        <SegmentedControl options={lineHeightOptions} value={headingSpacing} onChange={setHeadingSpacing} />
      </SettingRow>

      <SettingRow label={t("settings.editor.paragraphSpacing")}>
        <SegmentedControl options={lineHeightOptions} value={paragraphSpacing} onChange={setParagraphSpacing} />
      </SettingRow>

      <SettingRow label={t("settings.editor.listSpacing")}>
        <SegmentedControl options={lineHeightOptions} value={listSpacing} onChange={setListSpacing} />
      </SettingRow>

      <SettingRow label={t("settings.editor.listItemSpacing")}>
        <SegmentedControl options={lineHeightOptions} value={listItemSpacing} onChange={setListItemSpacing} />
      </SettingRow>

      <SettingRow label={t("settings.editor.editorWidth")}>
        <SegmentedControl options={editorWidthOptions} value={editorWidth} onChange={setEditorWidth} />
      </SettingRow>

      <SettingRow label={t("settings.editor.paragraphIndent")}>
        <SegmentedControl
          options={paragraphIndentOptions}
          value={paragraphIndent}
          onChange={setParagraphIndent}
        />
      </SettingRow>

      <SettingRow label={t("settings.editor.spellcheck")}>
        <Toggle checked={spellcheck} onChange={setSpellcheck} />
      </SettingRow>

      <SettingRow label={t("settings.editor.smartTypography")}>
        <Toggle checked={smartTypography} onChange={setSmartTypography} />
      </SettingRow>

      <SettingRow label={t("settings.editor.autoCloseBrackets")}>
        <Toggle checked={autoCloseBrackets} onChange={setAutoCloseBrackets} />
      </SettingRow>

      <SettingRow
        label={t("settings.editor.thesaurusAdaptForm")}
        description={t("settings.editor.thesaurusAdaptFormHint")}
      >
        <Toggle checked={thesaurusAdaptForm} onChange={setThesaurusAdaptForm} />
      </SettingRow>

      <SettingRow label={t("settings.editor.mermaidSplitView")}>
        <Toggle checked={mermaidSplitView} onChange={setMermaidSplitView} />
      </SettingRow>
    </div>
  );
}
