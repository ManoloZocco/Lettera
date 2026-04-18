import { type ComponentType, type ReactNode } from "react";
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
import { TypewriterSection } from "./sections/TypewriterSection";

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

export interface SettingsSection {
  id: SettingsTabId;
  labelKey: string;
  icon: ReactNode;
  Component: ComponentType;
  /**
   * i18n keys that describe the controls/labels/descriptions inside the
   * section. Used by the search bar to decide if a tab has any matches.
   */
  searchKeys: string[];
}

/** Single source of truth for the Settings tab order and content. */
export function getSettingsSections(): SettingsSection[] {
  return [
    {
      id: "appearance",
      labelKey: "settings.tabs.appearance",
      icon: <Palette size={16} />,
      Component: AppearanceSection,
      searchKeys: [
        "settings.appearance.theme",
        "settings.appearance.accentColor",
        "settings.appearance.themeSchedule.title",
        "settings.appearance.themeSchedule.description",
        "settings.appearance.themeSchedule.from",
        "settings.appearance.themeSchedule.to",
      ],
    },
    {
      id: "experience",
      labelKey: "settings.tabs.experience",
      icon: <Headphones size={16} />,
      Component: ExperienceSection,
      searchKeys: [
        "settings.experience.typingSound",
        "settings.experience.typingSoundDesc",
        "settings.experience.ambientSound",
        "settings.experience.ambientSoundDesc",
        "settings.experience.dfBackground",
        "settings.experience.dfBackgroundDesc",
      ],
    },
    {
      id: "editor",
      labelKey: "settings.tabs.editor",
      icon: <Type size={16} />,
      Component: EditorSection,
      searchKeys: [
        "settings.editor.fontFamily",
        "settings.editor.fontSize",
        "settings.editor.lineHeight",
        "settings.editor.editorWidth",
        "settings.editor.paragraphIndent",
        "settings.editor.spellcheck",
        "settings.editor.smartTypography",
        "settings.editor.autoCloseBrackets",
        "settings.editor.mermaidSplitView",
        "settings.editor.focusScope.title",
        "settings.editor.sidebarFileView",
        "settings.editor.sidebarFileView.tree",
        "settings.editor.sidebarFileView.card",
        "settings.editor.recentFilesLimit",
        "settings.editor.recentFilesLimitDesc",
        "settings.editor.distractionFree.title",
        "settings.editor.distractionFree.fontSize",
        "settings.editor.distractionFree.width",
      ],
    },
    {
      id: "typewriter",
      labelKey: "settings.tabs.typewriter",
      icon: <AlignCenter size={16} />,
      Component: TypewriterSection,
      searchKeys: [
        "settings.typewriter.positionLabel",
        "settings.typewriter.positionDescription",
        "settings.typewriter.scrollOnClickLabel",
        "settings.typewriter.scrollOnClickDescription",
      ],
    },
    {
      id: "saving",
      labelKey: "settings.tabs.saving",
      icon: <Save size={16} />,
      Component: SavingSection,
      searchKeys: [
        "settings.saving.autoSave",
        "settings.saving.autoSaveDesc",
        "settings.saving.backup",
        "settings.saving.backupDesc",
        "settings.saving.sync",
        "settings.saving.syncDesc",
      ],
    },
    {
      id: "shortcuts",
      labelKey: "settings.tabs.shortcuts",
      icon: <Keyboard size={16} />,
      Component: ShortcutsSection,
      searchKeys: [
        "settings.tabs.shortcuts",
        "keybindings.group.file",
        "keybindings.group.edit",
        "keybindings.group.format",
        "keybindings.group.view",
        "keybindings.group.writingModes",
      ],
    },
    {
      id: "snippets",
      labelKey: "settings.tabs.snippets",
      icon: <TextCursorInput size={16} />,
      Component: SnippetsSection,
      searchKeys: [
        "settings.tabs.snippets",
        "settings.snippets.newSnippet",
        "settings.snippets.trigger",
        "settings.snippets.content",
      ],
    },
    {
      id: "statistics",
      labelKey: "settings.tabs.statistics",
      icon: <BarChart3 size={16} />,
      Component: StatisticsSection,
      searchKeys: [
        "settings.statistics.dailyGoal",
        "settings.statistics.dailyGoalDesc",
        "settings.statistics.overview",
      ],
    },
    {
      id: "pomodoro",
      labelKey: "settings.pomodoro.title",
      icon: <Timer size={16} />,
      Component: PomodoroSection,
      searchKeys: [
        "settings.pomodoro.title",
        "settings.pomodoro.workDuration",
        "settings.pomodoro.shortBreakDuration",
        "settings.pomodoro.longBreakDuration",
        "settings.pomodoro.sessionsUntilLongBreak",
      ],
    },
    {
      id: "language",
      labelKey: "settings.tabs.language",
      icon: <Languages size={16} />,
      Component: LanguageSection,
      searchKeys: [
        "settings.language.title",
        "settings.language.description",
        "settings.language.community",
      ],
    },
    {
      id: "export",
      labelKey: "settings.tabs.export",
      icon: <FileOutput size={16} />,
      Component: ExportSection,
      searchKeys: [
        "settings.tabs.export",
        "settings.export.margins.narrow",
        "settings.export.margins.normal",
        "settings.export.margins.wide",
      ],
    },
    {
      id: "about",
      labelKey: "settings.tabs.about",
      icon: <Info size={16} />,
      Component: AboutSection,
      searchKeys: ["settings.about.skipStartScreen", "app.version", "app.tagline"],
    },
  ];
}

/**
 * Legacy export — retained for any external caller. The tab list is derived
 * from {@link getSettingsSections} to keep both renderers in sync.
 */
export const SETTINGS_TABS = getSettingsSections().map((s) => ({
  id: s.id,
  labelKey: s.labelKey,
  icon: s.icon,
  enabled: true,
}));

interface SettingsTabsProps {
  activeTab: SettingsTabId;
  onTabChange: (tab: SettingsTabId) => void;
  /** When provided, only tabs in this set are rendered. */
  visibleTabIds?: Set<SettingsTabId>;
}

export function SettingsTabs({ activeTab, onTabChange, visibleTabIds }: SettingsTabsProps) {
  const { t } = useTranslation();
  const sections = getSettingsSections();

  return (
    <nav
      className="w-56 shrink-0 py-2 px-2 space-y-0.5 overflow-y-auto scrollbar-thin"
      style={{ borderRight: "1px solid var(--border)" }}
    >
      {sections.map((tab) => {
        if (visibleTabIds && !visibleTabIds.has(tab.id)) return null;
        const label = t(tab.labelKey);
        return (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            title={label}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
              activeTab === tab.id
                ? "bg-primary/8 text-primary font-medium"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            }`}
          >
            {tab.icon}
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
