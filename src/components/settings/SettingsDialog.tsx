import { useState, useEffect, type ComponentType, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { X, GripHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { SettingsTabs, SETTINGS_TABS, type SettingsTabId } from "./SettingsTabs";
import { AppearanceSection } from "./sections/AppearanceSection";
import { EditorSection } from "./sections/EditorSection";
import { ShortcutsSection } from "./sections/ShortcutsSection";
import { SnippetsSection } from "./sections/SnippetsSection";
import { StatisticsSection } from "./sections/StatisticsSection";
import { SavingSection } from "./sections/SavingSection";
import { AboutSection } from "./sections/AboutSection";
import { LanguageSection } from "./sections/LanguageSection";
import { ExportSection } from "./sections/ExportSection";
import { PomodoroSection } from "./sections/PomodoroSection";
import { ExperienceSection } from "./sections/ExperienceSection";

/** Lazy map — components are only rendered when the tab is active */
const TAB_COMPONENTS: Partial<Record<SettingsTabId, ComponentType>> = {
  appearance: AppearanceSection,
  experience: ExperienceSection,
  editor: EditorSection,
  saving: SavingSection,
  shortcuts: ShortcutsSection,
  snippets: SnippetsSection,
  statistics: StatisticsSection,
  pomodoro: PomodoroSection,
  language: LanguageSection,
  export: ExportSection,
  about: AboutSection,
};

export function SettingsDialog() {
  const { t } = useTranslation();
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const [activeTab, setActiveTab] = useState<SettingsTabId>("appearance");
  const constraintsRef = useRef(null);

  const activeTabDef = SETTINGS_TABS.find((tab) => tab.id === activeTab);
  const ActiveSection = TAB_COMPONENTS[activeTab];

  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, setSettingsOpen]);

  return (
    <AnimatePresence>
      {settingsOpen && (
        <div
          ref={constraintsRef}
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center"
        >
          {/* Draggable Dialog Window */}
          <motion.div
            drag
            dragMomentum={false}
            dragConstraints={constraintsRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto relative w-full max-w-2xl h-[480px] bg-background/95 backdrop-blur-xl rounded-xl overflow-hidden flex flex-col"
            style={{ x: 0, y: 0, boxShadow: "var(--shadow-deep)", border: "1px solid var(--border)" }}
          >
            {/* Header / Drag Handle */}
            <div className="flex items-center justify-between px-4 py-2 shrink-0 group" style={{ borderBottom: "1px solid var(--border)", backgroundColor: "rgba(0,0,0,0.02)" }}>
              <div className="flex items-center gap-3 flex-1 cursor-grab active:cursor-grabbing h-full">
                <GripHorizontal size={14} className="text-muted-foreground/50 group-hover:text-muted-foreground transition-colors" />
                <h2 className="text-xs font-medium text-foreground uppercase tracking-wider select-none">
                  {t("settings.title", "Settings")} — {activeTabDef ? t(activeTabDef.labelKey) : ""}
                </h2>
              </div>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1 rounded-md hover:bg-foreground/5 transition-colors text-muted-foreground hover:text-foreground"
                aria-label={t("settings.close")}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body: tabs + content */}
            <div className="flex flex-1 min-h-0">
              <SettingsTabs activeTab={activeTab} onTabChange={setActiveTab} />
              <div className="flex-1 overflow-y-auto p-5 scrollbar-thin">
                {ActiveSection
                  ? <ActiveSection />
                  : <p className="text-sm text-muted-foreground italic">{t("settings.comingSoon")}</p>
                }
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
