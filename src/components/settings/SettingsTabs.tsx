import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Palette,
  Type,
  Save,
  Keyboard,
  TextCursorInput,
  BarChart3,
  Languages,
  FileOutput,
  Info,
  Timer,
  Headphones,
  AlignCenter,
} from "lucide-react";

export type SettingsTabId =
  | "appearance"
  | "experience"
  | "editor"
  | "typewriter"
  | "saving"
  | "shortcuts"
  | "snippets"
  | "statistics"
  | "pomodoro"
  | "language"
  | "export"
  | "about";

interface TabDef {
  id: SettingsTabId;
  labelKey: string;
  icon: ReactNode;
  enabled: boolean;
}

export const SETTINGS_TABS: TabDef[] = [
  { id: "appearance", labelKey: "settings.tabs.appearance", icon: <Palette size={16} />, enabled: true },
  { id: "experience", labelKey: "settings.tabs.experience", icon: <Headphones size={16} />, enabled: true },
  { id: "editor", labelKey: "settings.tabs.editor", icon: <Type size={16} />, enabled: true },
  { id: "typewriter", labelKey: "settings.tabs.typewriter", icon: <AlignCenter size={16} />, enabled: true },
  { id: "saving", labelKey: "settings.tabs.saving", icon: <Save size={16} />, enabled: true },
  { id: "shortcuts", labelKey: "settings.tabs.shortcuts", icon: <Keyboard size={16} />, enabled: true },
  { id: "snippets", labelKey: "settings.tabs.snippets", icon: <TextCursorInput size={16} />, enabled: true },
  { id: "statistics", labelKey: "settings.tabs.statistics", icon: <BarChart3 size={16} />, enabled: true },
  { id: "pomodoro", labelKey: "settings.pomodoro.title", icon: <Timer size={16} />, enabled: true },
  { id: "language", labelKey: "settings.tabs.language", icon: <Languages size={16} />, enabled: true },
  { id: "export", labelKey: "settings.tabs.export", icon: <FileOutput size={16} />, enabled: true },
  { id: "about", labelKey: "settings.tabs.about", icon: <Info size={16} />, enabled: true },
];

interface SettingsTabsProps {
  activeTab: SettingsTabId;
  onTabChange: (tab: SettingsTabId) => void;
}

export function SettingsTabs({ activeTab, onTabChange }: SettingsTabsProps) {
  const { t } = useTranslation();

  return (
    <nav className="w-44 shrink-0 py-2 px-2 space-y-0.5" style={{ borderRight: "1px solid var(--border)" }}>
      {SETTINGS_TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => tab.enabled && onTabChange(tab.id)}
          disabled={!tab.enabled}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
            activeTab === tab.id
              ? "bg-primary/8 text-primary font-medium"
              : tab.enabled
                ? "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                : "text-muted-foreground/40 cursor-not-allowed"
          }`}
        >
          {tab.icon}
          <span>{t(tab.labelKey)}</span>
        </button>
      ))}
    </nav>
  );
}
