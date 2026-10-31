import { useMemo } from "react";
import type { CSSProperties } from "react";
import { useAppStore } from "@/stores/app-store";
import { resolveEditorFontCss, LINE_HEIGHT_VALUES, EDITOR_WIDTH_VALUES, SPACING_MULTIPLIERS } from "@/lib/themes";

/**
 * The typography and spacing of the editor surface, read from the settings.
 * `style` goes on the content box; `className` is its class list.
 */
export function useEditorSurfaceStyle(): { style: CSSProperties; className: string } {
  const fontSize = useAppStore((s) => s.settings.fontSize);
  const editorZoom = useAppStore((s) => s.settings.editorZoom);
  const fontFamily = useAppStore((s) => s.settings.fontFamily);
  const lineHeight = useAppStore((s) => s.settings.lineHeight);
  const editorWidth = useAppStore((s) => s.settings.editorWidth);
  const headingSpacing = useAppStore((s) => s.settings.headingSpacing);
  const paragraphSpacing = useAppStore((s) => s.settings.paragraphSpacing);
  const listSpacing = useAppStore((s) => s.settings.listSpacing);
  const listItemSpacing = useAppStore((s) => s.settings.listItemSpacing);
  const paragraphIndent = useAppStore((s) => s.settings.paragraphIndent);
  const distractionFree = useAppStore((s) => s.distractionFree);
  const dfFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const dfWidth = useAppStore((s) => s.settings.distractionFreeWidth);

  const style = useMemo(() => {
    const activeFontSize = distractionFree ? dfFontSize : fontSize;
    const activeWidth = distractionFree ? `${dfWidth}px` : (EDITOR_WIDTH_VALUES[editorWidth] ?? "65ch");
    return {
      fontFamily: resolveEditorFontCss(fontFamily),
      fontSize: `${Math.round(activeFontSize * editorZoom * 10) / 10}px`,
      lineHeight: LINE_HEIGHT_VALUES[lineHeight] ?? 1.65,
      // Consumed by `.editor-content-box` (globals.css), which adds the block
      // handle gutter on top of this width instead of eating into it.
      "--editor-text-width": activeWidth,
      "--sp-heading": SPACING_MULTIPLIERS[headingSpacing] ?? 1,
      "--sp-paragraph": SPACING_MULTIPLIERS[paragraphSpacing] ?? 1,
      "--sp-list": SPACING_MULTIPLIERS[listSpacing] ?? 1,
      "--sp-list-item": SPACING_MULTIPLIERS[listItemSpacing] ?? 1,
    } as CSSProperties;
  }, [
    fontFamily,
    fontSize,
    lineHeight,
    editorWidth,
    distractionFree,
    dfFontSize,
    dfWidth,
    editorZoom,
    headingSpacing,
    paragraphSpacing,
    listSpacing,
    listItemSpacing,
  ]);

  const className = `mx-auto editor-content-box py-12 ${paragraphIndent === "first-line" ? "indent-paragraphs" : ""}`;

  return { style, className };
}
