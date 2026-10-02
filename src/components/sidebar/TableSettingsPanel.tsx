import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import {
  TABLE_DEFAULTS,
  type TableAlign,
  type TableBorderStyle,
  type TableValign,
} from "@/components/editor/extensions/Table";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
} from "lucide-react";

interface TableAppearance {
  padding: number;
  lineHeight: number;
  borderStyle: TableBorderStyle;
  borderColor: string;
  borderWidth: number;
  align: TableAlign;
  valign: TableValign;
}

const PADDING_MIN = 0;
const PADDING_MAX = 32;
const LINE_HEIGHT_MIN = 1.0;
const LINE_HEIGHT_MAX = 2.5;
const BORDER_WIDTH_MIN = 0;
const BORDER_WIDTH_MAX = 8;

const HORIZONTAL_ALIGN: { value: TableAlign; Icon: typeof AlignLeft }[] = [
  { value: "left", Icon: AlignLeft },
  { value: "center", Icon: AlignCenter },
  { value: "right", Icon: AlignRight },
];

const VERTICAL_ALIGN: { value: TableValign; Icon: typeof AlignVerticalJustifyStart }[] = [
  { value: "top", Icon: AlignVerticalJustifyStart },
  { value: "middle", Icon: AlignVerticalJustifyCenter },
  { value: "bottom", Icon: AlignVerticalJustifyEnd },
];

function capitalize(value: string): string {
  return value[0]!.toUpperCase() + value.slice(1);
}

export function TableSettingsPanel() {
  const { t } = useTranslation();
  const uid = useId();
  const editor = useAppStore((s) => s.editor);
  const [appearance, setAppearance] = useState<TableAppearance>(TABLE_DEFAULTS);

  useEffect(() => {
    if (!editor) return;
    const sync = () => {
      if (!editor.isActive("table")) return;
      const attrs = editor.getAttributes("table");
      setAppearance({
        padding: attrs.padding ?? TABLE_DEFAULTS.padding,
        lineHeight: attrs.lineHeight ?? TABLE_DEFAULTS.lineHeight,
        borderStyle: (attrs.borderStyle as TableBorderStyle) ?? TABLE_DEFAULTS.borderStyle,
        borderColor: attrs.borderColor ?? TABLE_DEFAULTS.borderColor,
        borderWidth: attrs.borderWidth ?? TABLE_DEFAULTS.borderWidth,
        align: (attrs.align as TableAlign) ?? TABLE_DEFAULTS.align,
        valign: (attrs.valign as TableValign) ?? TABLE_DEFAULTS.valign,
      });
    };
    sync();
    editor.on("selectionUpdate", sync);
    editor.on("update", sync);
    return () => {
      editor.off("selectionUpdate", sync);
      editor.off("update", sync);
    };
  }, [editor]);

  if (!editor) return null;

  const patch = (next: Partial<TableAppearance>) => {
    editor.chain().updateAttributes("table", next).run();
    setAppearance((prev) => ({ ...prev, ...next }));
  };

  const borderControlsDisabled = appearance.borderStyle === "none";

  return (
    <div className="flex flex-col h-full px-3 py-3 space-y-4 overflow-y-auto">
      <div className="space-y-1.5">
        <label htmlFor={`${uid}-padding`} className="text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.padding")}
        </label>
        <input id={`${uid}-padding`}
          type="number"
          min={PADDING_MIN}
          max={PADDING_MAX}
          value={appearance.padding}
          onChange={(e) =>
            patch({ padding: Math.min(PADDING_MAX, Math.max(PADDING_MIN, Number(e.target.value))) })
          }
          className="w-full rounded-md border border-control bg-background px-2 py-1 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${uid}-lineHeight`} className="text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.lineHeight")}
        </label>
        <input id={`${uid}-lineHeight`}
          type="number"
          step={0.1}
          min={LINE_HEIGHT_MIN}
          max={LINE_HEIGHT_MAX}
          value={appearance.lineHeight}
          onChange={(e) =>
            patch({ lineHeight: Math.min(LINE_HEIGHT_MAX, Math.max(LINE_HEIGHT_MIN, Number(e.target.value))) })
          }
          className="w-full rounded-md border border-control bg-background px-2 py-1 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <span id={`${uid}-borderStyle`} className="block text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.borderStyle")}
        </span>
        <div role="group" aria-labelledby={`${uid}-borderStyle`} className="flex gap-1">
          {(["all", "horizontal", "none"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => patch({ borderStyle: value })}
              aria-pressed={appearance.borderStyle === value}
              className={`flex-1 px-2 py-1 rounded-md text-caption transition-colors ${
                appearance.borderStyle === value
                  ? "bg-foreground/5 text-foreground font-medium"
                  : "text-muted-foreground hover:text-muted-foreground"
              }`}
            >
              {t(`table.borders${capitalize(value)}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${uid}-borderColor`} className="text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.borderColor")}
        </label>
        <input id={`${uid}-borderColor`}
          type="color"
          value={appearance.borderColor}
          disabled={borderControlsDisabled}
          onChange={(e) => patch({ borderColor: e.target.value })}
          className="w-full h-7 rounded-md border border-border bg-background disabled:opacity-40"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${uid}-borderWidth`} className="text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.borderWidth")}
        </label>
        <input id={`${uid}-borderWidth`}
          type="number"
          min={BORDER_WIDTH_MIN}
          max={BORDER_WIDTH_MAX}
          value={appearance.borderWidth}
          disabled={borderControlsDisabled}
          onChange={(e) =>
            patch({ borderWidth: Math.min(BORDER_WIDTH_MAX, Math.max(BORDER_WIDTH_MIN, Number(e.target.value))) })
          }
          className="w-full rounded-md border border-control bg-background px-2 py-1 text-xs disabled:opacity-40"
        />
      </div>

      <div className="space-y-1.5">
        <span id={`${uid}-align`} className="block text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.align")}
        </span>
        <div role="group" aria-labelledby={`${uid}-align`} className="flex gap-1">
          {HORIZONTAL_ALIGN.map(({ value, Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => patch({ align: value })}
              aria-pressed={appearance.align === value}
              aria-label={t(`table.settings.align${capitalize(value)}`)}
              title={t(`table.settings.align${capitalize(value)}`)}
              className={`flex-1 flex items-center justify-center py-1 rounded-md transition-colors ${
                appearance.align === value
                  ? "bg-foreground/5 text-foreground"
                  : "text-muted-foreground hover:text-muted-foreground"
              }`}
            >
              <Icon size={13} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span id={`${uid}-valign`} className="block text-caption uppercase tracking-wider text-muted-foreground">
          {t("table.settings.valign")}
        </span>
        <div role="group" aria-labelledby={`${uid}-valign`} className="flex gap-1">
          {VERTICAL_ALIGN.map(({ value, Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => patch({ valign: value })}
              aria-pressed={appearance.valign === value}
              aria-label={t(`table.settings.valign${capitalize(value)}`)}
              title={t(`table.settings.valign${capitalize(value)}`)}
              className={`flex-1 flex items-center justify-center py-1 rounded-md transition-colors ${
                appearance.valign === value
                  ? "bg-foreground/5 text-foreground"
                  : "text-muted-foreground hover:text-muted-foreground"
              }`}
            >
              <Icon size={13} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
