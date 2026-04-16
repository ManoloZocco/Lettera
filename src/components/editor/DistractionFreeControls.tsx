import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Type, ArrowLeftRight, Minimize2 } from "lucide-react";

export function DistractionFreeControls() {
  const { t } = useTranslation();
  const distractionFree = useAppStore((s) => s.distractionFree);
  const toggleDistractionFree = useAppStore((s) => s.toggleDistractionFree);
  const dfFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const dfWidth = useAppStore((s) => s.settings.distractionFreeWidth);
  const setDfFontSize = useAppStore((s) => s.setDistractionFreeFontSize);
  const setDfWidth = useAppStore((s) => s.setDistractionFreeWidth);

  // Escape key exits distraction-free mode
  useEffect(() => {
    if (!distractionFree) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        toggleDistractionFree();
      }
    };
    window.addEventListener("keydown", handler, true); // capture phase
    return () => window.removeEventListener("keydown", handler, true);
  }, [distractionFree, toggleDistractionFree]);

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
        <button
          className="df-exit-button"
          onClick={toggleDistractionFree}
          title={t("df.exit")}
        >
          <Minimize2 size={14} />
          <span>{t("df.exit")}</span>
        </button>
      </div>
    </div>
  );
}
