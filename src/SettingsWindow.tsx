import { useState, useEffect, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { usePlatform } from "@/hooks/usePlatform";

import { SettingsTabs, SETTINGS_TABS, type SettingsTabId } from "@/components/settings/SettingsTabs";
import { AppearanceSection } from "@/components/settings/sections/AppearanceSection";
import { EditorSection } from "@/components/settings/sections/EditorSection";
import { ShortcutsSection } from "@/components/settings/sections/ShortcutsSection";
import { SnippetsSection } from "@/components/settings/sections/SnippetsSection";
import { StatisticsSection } from "@/components/settings/sections/StatisticsSection";
import { SavingSection } from "@/components/settings/sections/SavingSection";
import { AboutSection } from "@/components/settings/sections/AboutSection";
import { LanguageSection } from "@/components/settings/sections/LanguageSection";
import { ExportSection } from "@/components/settings/sections/ExportSection";
import { PomodoroSection } from "@/components/settings/sections/PomodoroSection";
import { ExperienceSection } from "@/components/settings/sections/ExperienceSection";
import { TypewriterSection } from "@/components/settings/sections/TypewriterSection";
import { useTheme } from "@/hooks/useTheme";

const TAB_COMPONENTS: Partial<Record<SettingsTabId, ComponentType>> = {
  appearance: AppearanceSection,
  experience: ExperienceSection,
  editor: EditorSection,
  typewriter: TypewriterSection,
  saving: SavingSection,
  shortcuts: ShortcutsSection,
  snippets: SnippetsSection,
  statistics: StatisticsSection,
  pomodoro: PomodoroSection,
  language: LanguageSection,
  export: ExportSection,
  about: AboutSection,
};

export default function SettingsWindow() {
  const { t } = useTranslation();
  useTheme(); // Apply theme to settings window
  const platform = usePlatform();
  const isMac = platform === "macos";
  
  const [activeTab, setActiveTab] = useState<SettingsTabId>("appearance");
  const activeTabDef = SETTINGS_TABS.find((tab) => tab.id === activeTab);
  const ActiveSection = TAB_COMPONENTS[activeTab];

  // Broadcast settings changes to other windows
  useEffect(() => {
    let lastSettings = JSON.stringify(useAppStore.getState().settings);
    
    const unsub = useAppStore.subscribe(
      (s) => s.settings,
      async (settings) => {
        const current = JSON.stringify(settings);
        if (current === lastSettings) return;
        lastSettings = current;

        try {
          const { emit } = await import("@tauri-apps/api/event");
          await emit("settings-changed", settings);
        } catch (err) {
          console.error("Failed to emit settings-changed:", err);
        }
      }
    );
    return unsub;
  }, []);



  const handleMouseDown = async (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select")) return;
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      await getCurrentWindow().startDragging();
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden border border-border shadow-xl">
      {/* Header / Native Drag Zone — stesso pattern di Titlebar.tsx */}
      <div
        className="flex items-center h-titlebar border-b border-border/50 select-none shrink-0 bg-muted/30"
        style={{ pointerEvents: isMac ? "none" : undefined }}
      >
        {/* Spacer per traffic lights nativi macOS (identico a Titlebar) */}
        {isMac && <div className="w-[74px] shrink-0" />}

        <div
          onMouseDown={handleMouseDown}
          className="flex-1 flex items-center justify-center"
          style={{ pointerEvents: isMac ? "auto" : undefined }}
        >
          <h2 className="text-xs font-medium text-foreground uppercase tracking-wider">
            {activeTabDef ? t(activeTabDef.labelKey) : t("settings.title", "Impostazioni")}
          </h2>
        </div>

        {/* Spacer destro per bilanciare visivamente */}
        {isMac && <div className="w-[74px] shrink-0" />}
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0">
        <SettingsTabs activeTab={activeTab} onTabChange={setActiveTab} />
        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
          {ActiveSection
            ? <ActiveSection />
            : <p className="text-sm text-muted-foreground italic">{t("settings.comingSoon")}</p>
          }
        </div>
      </div>
    </div>
  );
}
