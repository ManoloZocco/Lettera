import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "react-i18next";
import { Type, ArrowLeftRight } from "lucide-react";

export function DistractionFreeControls() {
  const { t } = useTranslation();
  const distractionFree = useAppStore((s) => s.distractionFree);
  const dfFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const dfWidth = useAppStore((s) => s.settings.distractionFreeWidth);
  const setDfFontSize = useAppStore((s) => s.setDistractionFreeFontSize);
  const setDfWidth = useAppStore((s) => s.setDistractionFreeWidth);

  if (!distractionFree) return null;

  return (
    <div className="df-controls">
      <div className="df-controls-inner">
        <div className="df-control-row">
          <Type size={14} />
          <input
            type="range"
            min={14}
            max={36}
            step={1}
            value={dfFontSize}
            onChange={(e) => setDfFontSize(Number(e.target.value))}
            title={t("df.fontSize")}
          />
          <span className="df-control-value">{dfFontSize}px</span>
        </div>
        <div className="df-control-row">
          <ArrowLeftRight size={14} />
          <input
            type="range"
            min={500}
            max={1200}
            step={20}
            value={dfWidth}
            onChange={(e) => setDfWidth(Number(e.target.value))}
            title={t("df.width")}
          />
          <span className="df-control-value">{dfWidth}px</span>
        </div>
      </div>
    </div>
  );
}
