import { useMemo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { FONT_FAMILIES, resolveEditorFontCss } from "@/lib/themes";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type {
  FontFamily,
  LineHeight,
  EditorWidth,
  ParagraphIndent,
  FocusModeScope,
} from "@/stores/app-store";
import { Toggle, SettingRow, SegmentedControl, SearchableBlock } from "../shared";
import { useMatchesSearch } from "../settings-search";
import { Select } from "@/components/ui/Select";
import { listSystemFontFamilies } from "@/lib/tauri";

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
  const mermaidSplitView = useAppStore((s) => s.settings.mermaidSplitView);
  const setMermaidSplitView = useAppStore((s) => s.setMermaidSplitView);
  const focusModeOpacity = useAppStore((s) => s.settings.focusModeOpacity);
  const setFocusModeOpacity = useAppStore((s) => s.setFocusModeOpacity);
  const focusModeScope = useAppStore((s) => s.settings.focusModeScope);
  const setFocusModeScope = useAppStore((s) => s.setFocusModeScope);
  const sidebarFileView = useAppStore((s) => s.settings.sidebarFileView);
  const setSidebarFileView = useAppStore((s) => s.setSidebarFileView);
  const recentFilesLimit = useAppStore((s) => s.settings.recentFilesLimit);
  const setRecentFilesLimit = useAppStore((s) => s.setRecentFilesLimit);
  const distractionFreeFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const setDistractionFreeFontSize = useAppStore((s) => s.setDistractionFreeFontSize);
  const distractionFreeWidth = useAppStore((s) => s.settings.distractionFreeWidth);
  const setDistractionFreeWidth = useAppStore((s) => s.setDistractionFreeWidth);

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

  const focusScopeOptions = useMemo<{ value: FocusModeScope; label: string }[]>(() => [
    { value: "sentence", label: t("settings.editor.focusScope.sentence", "Sentence") },
    { value: "paragraph", label: t("settings.editor.focusScope.paragraph", "Paragraph") },
    { value: "line", label: t("settings.editor.focusScope.line", "Line") },
  ], [t]);

  const sidebarFileViewOptions = useMemo<{ value: "tree" | "card"; label: string }[]>(() => [
    { value: "tree", label: t("settings.editor.sidebarFileView.tree", "Tree") },
    { value: "card", label: t("settings.editor.sidebarFileView.card", "Cards") },
  ], [t]);

  const focusOpacityMatches = useMatchesSearch(
    t("settings.editor.focusOpacity.label", "Focus mode opacity"),
    t("settings.editor.focusOpacity.description", "How much non-active paragraphs are faded"),
  );

  return (
    <div className="space-y-5">
      {/* Font family + preview */}
      <SearchableBlock terms={[t("settings.editor.fontFamily")]}>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-foreground">{t("settings.editor.fontFamily")}</span>
            <div className="w-64 max-w-[min(100%,20rem)]">
              <Select
                value={fontFamily}
                onChange={(val) => setFontFamily(val as FontFamily)}
                options={fontSelectOptions}
              />
            </div>
          </div>
          <div
            className="mt-1 p-3 rounded-md border border-border bg-foreground/[0.02] text-sm text-foreground/80"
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
              <p className="text-[11px] text-muted-foreground/70">
                {t(
                  "settings.editor.editorZoomDesc",
                  "Only changes the size shown in the editor.",
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-muted-foreground tabular-nums w-11 text-right">
                {Math.round(editorZoom * 100)}%
              </span>
              <button
                onClick={resetEditorZoom}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground"
                aria-label={t("settings.editor.resetZoom", "Reset zoom")}
                title={t("settings.editor.resetZoom", "Reset zoom")}
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
          <input
            type="range"
            min={75}
            max={150}
            step={5}
            value={Math.round(editorZoom * 100)}
            onChange={(e) => setEditorZoom(Number(e.target.value) / 100)}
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

      <SettingRow
        label={t("settings.editor.sidebarFileView", "Sidebar file view")}
        description={t(
          "settings.editor.sidebarFileViewDesc",
          "How files appear in the sidebar panel.",
        )}
      >
        <SegmentedControl
          options={sidebarFileViewOptions}
          value={sidebarFileView}
          onChange={setSidebarFileView}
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

      <SettingRow label={t("settings.editor.mermaidSplitView")}>
        <Toggle checked={mermaidSplitView} onChange={setMermaidSplitView} />
      </SettingRow>

      <SettingRow label={t("settings.editor.focusScope.title", "Focus scope")}>
        <SegmentedControl
          options={focusScopeOptions}
          value={focusModeScope}
          onChange={setFocusModeScope}
        />
      </SettingRow>

      {focusOpacityMatches && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {t("settings.editor.focusOpacity.label", "Focus mode opacity")}
            </p>
            <span className="text-xs text-muted-foreground">{Math.round(focusModeOpacity * 100)}%</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("settings.editor.focusOpacity.description", "How much non-active paragraphs are faded")}
          </p>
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
      )}

      {/* Recent files limit */}
      <SearchableBlock
        terms={[
          t("settings.editor.recentFilesLimit"),
          t("settings.editor.recentFilesLimitDesc"),
        ]}
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-sm text-foreground">
              {t("settings.editor.recentFilesLimit", "Recent files to keep")}
            </p>
            <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">
              {recentFilesLimit}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground/70">
            {t(
              "settings.editor.recentFilesLimitDesc",
              "Maximum number of entries kept in the Recent list.",
            )}
          </p>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={recentFilesLimit}
            onChange={(e) => setRecentFilesLimit(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
      </SearchableBlock>

      {/* Distraction-free */}
      <SearchableBlock
        terms={[
          t("settings.editor.distractionFree.title"),
          t("settings.editor.distractionFree.fontSize"),
          t("settings.editor.distractionFree.width"),
        ]}
      >
        <div className="pt-1 space-y-3 border-t border-border">
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider pt-3">
            {t("settings.editor.distractionFree.title", "Distraction-free")}
          </h3>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-sm text-foreground">
                {t("settings.editor.distractionFree.fontSize", "Text size")}
              </p>
              <span className="text-xs text-muted-foreground tabular-nums w-10 text-right">
                {distractionFreeFontSize}px
              </span>
            </div>
            <input
              type="range"
              min={14}
              max={24}
              step={1}
              value={distractionFreeFontSize}
              onChange={(e) => setDistractionFreeFontSize(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-sm text-foreground">
                {t("settings.editor.distractionFree.width", "Column width")}
              </p>
              <span className="text-xs text-muted-foreground tabular-nums w-12 text-right">
                {distractionFreeWidth}px
              </span>
            </div>
            <input
              type="range"
              min={520}
              max={920}
              step={10}
              value={distractionFreeWidth}
              onChange={(e) => setDistractionFreeWidth(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
        </div>
      </SearchableBlock>
    </div>
  );
}
