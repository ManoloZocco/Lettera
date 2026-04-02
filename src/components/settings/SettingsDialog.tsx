import { useState, useEffect, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import FocusTrap from "focus-trap-react";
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
...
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
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={t("settings.title", "Settings")}
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setSettingsOpen(false)}
          />

          {/* Dialog */}
          <FocusTrap focusTrapOptions={{ allowOutsideClick: true, escapeDeactivates: false }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-2xl h-[480px] bg-background rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
              <h2 className="text-sm font-medium text-foreground">
                {activeTabDef ? t(activeTabDef.labelKey) : ""}
              </h2>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
                aria-label={t("settings.close")}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body: tabs + content */}
            <div className="flex flex-1 min-h-0">
              <SettingsTabs activeTab={activeTab} onTabChange={setActiveTab} />
              <div className="flex-1 overflow-y-auto p-5">
                {ActiveSection
                  ? <ActiveSection />
                  : <p className="text-sm text-muted-foreground italic">{t("settings.comingSoon")}</p>
                }
              </div>
            </div>
          </motion.div>
          </FocusTrap>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
