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
  Headphones,
  AlignCenter,
  SlidersHorizontal,
} from "lucide-react";

import { AppearanceSection } from "./sections/AppearanceSection";
import { EditorSection } from "./sections/EditorSection";
import { ShortcutsSection } from "./sections/ShortcutsSection";
import { SnippetsSection } from "./sections/SnippetsSection";
import { VaultDataSection } from "./sections/vault-data/VaultDataSection";
import { AboutSection } from "./sections/AboutSection";
import { LanguageSection } from "./sections/LanguageSection";
import { ExportSection } from "./sections/ExportSection";
import { SoundsSection } from "./sections/SoundsSection";
import { WritingModesSection } from "./sections/WritingModesSection";
import { GeneralSection } from "./sections/GeneralSection";
import { DailyWritingSection } from "./sections/DailyWritingSection";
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
      id: "general",
      labelKey: "settings.tabs.general",
      icon: <SlidersHorizontal aria-hidden="true" size={16} />,
      Component: GeneralSection,
      searchKeys: [
        "settings.general.startup",
        "settings.about.startupMode",
        "settings.saving.restoreSession",
        "settings.saving.restoreSessionDesc",
        "settings.general.sidebar",
        "settings.editor.sidebarFileView",
        "settings.editor.sidebarFileView.tree",
        "settings.editor.sidebarFileView.card",
        "settings.editor.recentFilesLimit",
        "settings.editor.recentFilesLimitDesc",
      ],
    },
    {
      id: "appearance",
      labelKey: "settings.tabs.appearance",
      icon: <Palette aria-hidden="true" size={16} />,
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
      id: "editor",
      labelKey: "settings.tabs.editor",
      icon: <Type aria-hidden="true" size={16} />,
      Component: EditorSection,
      searchKeys: [
        "settings.editor.fontFamily",
        "settings.editor.fontSize",
        "settings.editor.editorZoom",
        "settings.editor.lineHeight",
        "settings.editor.headingSpacing",
        "settings.editor.paragraphSpacing",
        "settings.editor.listSpacing",
        "settings.editor.listItemSpacing",
        "settings.editor.editorWidth",
        "settings.editor.paragraphIndent",
        "settings.editor.spellcheck",
        "settings.editor.smartTypography",
        "settings.editor.autoCloseBrackets",
        "settings.editor.thesaurusAdaptForm",
        "settings.editor.mermaidSplitView",
      ],
    },
    {
      id: "writingModes",
      labelKey: "settings.tabs.writingModes",
      icon: <AlignCenter aria-hidden="true" size={16} />,
      Component: WritingModesSection,
      searchKeys: [
        "settings.writingModes.focus",
        "settings.editor.focusScope.title",
        "settings.editor.focusOpacity.label",
        "settings.tabs.typewriter",
        "settings.typewriter.positionLabel",
        "settings.typewriter.positionDescription",
        "settings.typewriter.scrollOnClickLabel",
        "settings.typewriter.scrollOnClickDescription",
        "settings.editor.distractionFree.title",
        "settings.editor.distractionFree.fontSize",
        "settings.editor.distractionFree.width",
        "settings.experience.dfBackground",
        "settings.experience.dfBackgroundDesc",
      ],
    },
    {
      id: "sounds",
      labelKey: "settings.tabs.sounds",
      icon: <Headphones aria-hidden="true" size={16} />,
      Component: SoundsSection,
      searchKeys: [
        "settings.experience.typingSound",
        "settings.experience.typingSoundDesc",
        "ambient.title",
        "settings.experience.ambientSoundDesc",
        "ambient.mixes",
        "ambient.savedMixes",
        "settings.experience.ambient.group.rain",
        "settings.experience.ambient.group.storm",
        "settings.experience.ambient.group.fireplace",
        "settings.experience.ambient.group.stream",
        "settings.experience.ambient.group.waves",
        "settings.experience.ambient.group.cafe",
        "settings.experience.ambient.group.noise",
        "settings.experience.ambient.noise.white",
        "settings.experience.ambient.noise.pink",
        "settings.experience.ambient.noise.brown",
      ],
    },
    {
      id: "vaultData",
      labelKey: "settings.tabs.vaultData",
      icon: <Save aria-hidden="true" size={16} />,
      Component: VaultDataSection,
      searchKeys: [
        "settings.vaultData.vault",
        "settings.vaultData.vaultDesc",
        "settings.vaultData.noVault",
        "settings.vaultData.clearVault",
        "settings.configLocation.label",
        "settings.configLocation.app",
        "settings.configLocation.vault",
        "settings.saving.interval",
        "settings.saving.autoSave",
        "settings.saving.autoSaveDesc",
        "settings.saving.backup",
        "settings.saving.backupDesc",
        "settings.saving.versionHistory",
        "settings.saving.versionHistoryDesc",
        "settings.sync.title",
        "settings.sync.description",
        "settings.sync.createSpace",
        "settings.sync.joinSpace",
      ],
    },
    {
      id: "shortcuts",
      labelKey: "settings.tabs.shortcuts",
      icon: <Keyboard aria-hidden="true" size={16} />,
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
      icon: <TextCursorInput aria-hidden="true" size={16} />,
      Component: SnippetsSection,
      searchKeys: [
        "settings.tabs.snippets",
        "settings.snippets.newSnippet",
        "settings.snippets.trigger",
        "settings.snippets.content",
      ],
    },
    {
      id: "dailyWriting",
      labelKey: "settings.tabs.dailyWriting",
      icon: <BarChart3 aria-hidden="true" size={16} />,
      Component: DailyWritingSection,
      searchKeys: [
        "settings.tabs.statistics",
        "settings.statistics.dailyGoal",
        "settings.statistics.dailyGoalDesc",
        "settings.statistics.overview",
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
      icon: <Languages aria-hidden="true" size={16} />,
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
      icon: <FileOutput aria-hidden="true" size={16} />,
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
      icon: <Info aria-hidden="true" size={16} />,
      Component: AboutSection,
      searchKeys: [
        "app.version",
        "app.tagline",
        "settings.experience.replayWelcome",
        "settings.experience.replayWelcomeDesc",
      ],
    },
  ];
}
