import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Type, ArrowLeftRight, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function DistractionFreeControls() {
  const { t } = useTranslation();
  const distractionFree = useAppStore((s) => s.distractionFree);
  const toggleDistractionFree = useAppStore((s) => s.toggleDistractionFree);
  const dfFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const dfWidth = useAppStore((s) => s.settings.distractionFreeWidth);
  const setDfFontSize = useAppStore((s) => s.setDistractionFreeFontSize);
  const setDfWidth = useAppStore((s) => s.setDistractionFreeWidth);

  // Show the panel for a few seconds on entry so first-time users learn it
  // exists, then hand control back to the hover/focus reveal behavior.
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    if (!distractionFree) return;
    const raf = requestAnimationFrame(() => setIntro(true));
    const id = setTimeout(() => setIntro(false), 3000);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(id);
      setIntro(false);
    };
  }, [distractionFree]);

  // Escape key exits distraction-free mode
  useEffect(() => {
    if (!distractionFree) return;
    const handler = (e: KeyboardEvent) => {
      // Esc belongs to an open menu or dialog first; only a bare Esc leaves the mode.
      if (e.defaultPrevented || document.querySelector('[role="menu"], [role="dialog"]')) return;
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
    <div className={cn("df-controls", intro && "df-controls--intro")}>
      <div className="df-controls-inner">
        <div className="df-control-row">
          <Type size={14} aria-hidden="true" />
          <input
            type="range"
            min={14}
            max={36}
            step={1}
            value={dfFontSize}
            onChange={(e) => setDfFontSize(Number(e.target.value))}
            aria-label={t("df.fontSize")}
            aria-valuetext={`${dfFontSize}px`}
            title={t("df.fontSize")}
          />
          <span className="df-control-value">{dfFontSize}px</span>
        </div>
        <div className="df-control-row">
          <ArrowLeftRight size={14} aria-hidden="true" />
          <input
            type="range"
            min={500}
            max={1200}
            step={20}
            value={dfWidth}
            onChange={(e) => setDfWidth(Number(e.target.value))}
            aria-label={t("df.width")}
            aria-valuetext={`${dfWidth}px`}
            title={t("df.width")}
          />
          <span className="df-control-value">{dfWidth}px</span>
        </div>
        <button
          className="df-exit-button"
          onClick={toggleDistractionFree}
          title={t("df.exit")}
        >
          <Minimize2 size={14} aria-hidden="true" />
          <span>{t("df.exit")}</span>
        </button>
      </div>
    </div>
  );
}
