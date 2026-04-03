import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";

const POSITION_OPTIONS = [
  { label: "Alto", value: 0.33 },
  { label: "Centro", value: 0.5 },
  { label: "Basso", value: 0.66 },
];

export function TypewriterSection() {
  const { t } = useTranslation();
  const typewriterPosition = useAppStore((s) => s.settings.typewriterPosition);
  const typewriterScrollOnClick = useAppStore((s) => s.settings.typewriterScrollOnClick);
  const setTypewriterPosition = useAppStore((s) => s.setTypewriterPosition);
  const setTypewriterScrollOnClick = useAppStore((s) => s.setTypewriterScrollOnClick);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-medium mb-1">
          {t("settings.typewriter.positionLabel", "Posizione cursore")}
        </h3>
        <p className="text-xs text-muted-foreground mb-3">
          {t("settings.typewriter.positionDescription", "Posizione verticale del cursore durante la scrittura")}
        </p>
        <div className="flex gap-2">
          {POSITION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setTypewriterPosition(opt.value)}
              className={`flex-1 py-2 px-3 rounded-lg text-sm border transition-colors ${
                typewriterPosition === opt.value
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">
            {t("settings.typewriter.scrollOnClickLabel", "Centra al click")}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("settings.typewriter.scrollOnClickDescription", "Centra il cursore anche quando clicchi nel testo")}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={typewriterScrollOnClick}
          onClick={() => setTypewriterScrollOnClick(!typewriterScrollOnClick)}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
            typewriterScrollOnClick ? "bg-primary" : "bg-switch-background"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
              typewriterScrollOnClick ? "translate-x-4" : "translate-x-0"
            }`}
          />
        </button>
      </div>
    </div>
  );
}
