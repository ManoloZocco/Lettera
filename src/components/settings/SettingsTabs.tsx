import { type ReactNode } from "react";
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
} from "lucide-react";

export type SettingsTabId =
  | "appearance"
  | "editor"
  | "saving"
  | "shortcuts"
  | "snippets"
  | "statistics"
  | "language"
  | "export"
  | "about";

interface TabDef {
  id: SettingsTabId;
  label: string;
  icon: ReactNode;
  enabled: boolean;
}

export const SETTINGS_TABS: TabDef[] = [
  { id: "appearance", label: "Appearance", icon: <Palette size={16} />, enabled: true },
  { id: "editor", label: "Editor", icon: <Type size={16} />, enabled: true },
  { id: "saving", label: "Saving", icon: <Save size={16} />, enabled: false },
  { id: "shortcuts", label: "Shortcuts", icon: <Keyboard size={16} />, enabled: false },
  { id: "snippets", label: "Snippets", icon: <TextCursorInput size={16} />, enabled: false },
  { id: "statistics", label: "Statistics", icon: <BarChart3 size={16} />, enabled: false },
  { id: "language", label: "Language", icon: <Languages size={16} />, enabled: false },
  { id: "export", label: "Export", icon: <FileOutput size={16} />, enabled: false },
  { id: "about", label: "About", icon: <Info size={16} />, enabled: true },
];

interface SettingsTabsProps {
  activeTab: SettingsTabId;
  onTabChange: (tab: SettingsTabId) => void;
}

export function SettingsTabs({ activeTab, onTabChange }: SettingsTabsProps) {
  return (
    <nav className="w-44 shrink-0 border-r border-border py-2 px-2 space-y-0.5">
      {SETTINGS_TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => tab.enabled && onTabChange(tab.id)}
          disabled={!tab.enabled}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
            activeTab === tab.id
              ? "bg-accent/10 text-accent font-medium"
              : tab.enabled
                ? "text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
                : "text-foreground-secondary/40 cursor-not-allowed"
          }`}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
