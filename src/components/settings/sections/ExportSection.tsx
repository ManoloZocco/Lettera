import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore, type DocxStyle, type ExportPdfLineSpacing, type PdfMargins } from "@/stores/app-store";
import { Slider } from "@/components/ui/Slider";
import { SettingRow } from "../shared";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

export function ExportSection() {
  const { t } = useTranslation();

  const exportPdfMargins = useAppStore((s) => s.settings.exportPdfMargins);
  const setExportPdfMargins = useAppStore((s) => s.setExportPdfMargins);

  const exportPdfFontSizePt = useAppStore((s) => s.settings.exportPdfFontSizePt);
  const setExportPdfFontSizePt = useAppStore((s) => s.setExportPdfFontSizePt);

  const exportPdfLineSpacing = useAppStore((s) => s.settings.exportPdfLineSpacing);
  const setExportPdfLineSpacing = useAppStore((s) => s.setExportPdfLineSpacing);

  const exportDocxStyle = useAppStore((s) => s.settings.exportDocxStyle);
  const setExportDocxStyle = useAppStore((s) => s.setExportDocxStyle);

  const marginOptions = useMemo<{ value: PdfMargins; label: string }[]>(
    () => [
      { value: "narrow", label: t("settings.export.margins.narrow") },
      { value: "normal", label: t("settings.export.margins.normal") },
      { value: "wide", label: t("settings.export.margins.wide") },
    ],
    [t],
  );

  const lineSpacingOptions = useMemo<{ value: ExportPdfLineSpacing; label: string }[]>(
    () => [
      { value: "single", label: t("settings.export.lineSpacing.single") },
      { value: "onePointFive", label: t("settings.export.lineSpacing.onePointFive") },
      { value: "double", label: t("settings.export.lineSpacing.double") },
    ],
    [t],
  );

  const docxStyleOptions = useMemo<{ value: DocxStyle; label: string }[]>(
    () => [
      { value: "classic", label: t("settings.export.docxStyle.classic") },
      { value: "modern", label: t("settings.export.docxStyle.modern") },
    ],
    [t],
  );

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.export.pdfDefaults")}
        </h3>

        <div className="space-y-4">
          <SettingRow label={t("settings.export.margins")}>
            <SegmentedControl options={marginOptions} value={exportPdfMargins} onChange={setExportPdfMargins} />
          </SettingRow>

          <SettingRow label={t("settings.export.fontSizePt")}>
            <div className="w-64 space-y-2">
              <Slider label={t("settings.export.fontSizePt")} value={exportPdfFontSizePt} min={10} max={14} step={1} onChange={setExportPdfFontSizePt} />
              <div className="flex items-center justify-between text-caption text-muted-foreground">
                <span>10pt</span>
                <span className="text-foreground">{exportPdfFontSizePt}pt</span>
                <span>14pt</span>
              </div>
            </div>
          </SettingRow>

          <SettingRow label={t("settings.export.lineSpacing")}>
            <SegmentedControl options={lineSpacingOptions} value={exportPdfLineSpacing} onChange={setExportPdfLineSpacing} />
          </SettingRow>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.export.docxDefaults")}
        </h3>

        <SettingRow label={t("settings.export.docxStyle")}>
          <SegmentedControl options={docxStyleOptions} value={exportDocxStyle} onChange={setExportDocxStyle} />
        </SettingRow>
      </div>

      <p className="text-caption text-muted-foreground">
        {t("settings.export.desc")}
      </p>
    </div>
  );
}

