import { type ComponentType, type ReactNode } from "react";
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
import { VaultDataSection } from "./sections/vault-data/VaultDataSection";
import { AboutSection } from "./sections/AboutSection";
import { LanguageSection } from "./sections/LanguageSection";
import { ExportSection } from "./sections/ExportSection";
import { PomodoroSection } from "./sections/PomodoroSection";
import { ExperienceSection } from "./sections/ExperienceSection";
import { TypewriterSection } from "./sections/TypewriterSection";
import type { SettingsTabId } from "./settings-tab-ids";

export type { SettingsTabId } from "./settings-tab-ids";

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
      id: "vaultData",
      labelKey: "settings.tabs.vaultData",
      icon: <Save size={16} />,
      Component: VaultDataSection,
      searchKeys: [
        "settings.vaultData.vault",
        "settings.vaultData.vaultDesc",
        "settings.vaultData.noVault",
        "settings.vaultData.clearVault",
        "settings.saving.restoreSession",
        "settings.saving.interval",
        "settings.saving.autoSave",
        "settings.saving.autoSaveDesc",
        "settings.saving.backup",
        "settings.saving.backupDesc",
        "settings.sync.title",
        "settings.sync.description",
        "settings.sync.createSpace",
        "settings.sync.joinSpace",
        "settings.saving.versionHistory",
        "settings.saving.versionHistoryDesc",
        "settings.configLocation.label",
        "settings.configLocation.app",
        "settings.configLocation.vault",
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
      searchKeys: ["settings.about.startupMode", "app.version", "app.tagline"],
    },
  ];
}
