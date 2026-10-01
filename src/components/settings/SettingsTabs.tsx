import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { getSettingsSections, type SettingsTabId } from "./settings-sections";
import { SETTINGS_PANEL_ID, settingsTabId } from "./settings-tab-ids";

interface SettingsTabsProps {
  activeTab: SettingsTabId;
  onTabChange: (tab: SettingsTabId) => void;
  /** When provided, only tabs in this set are rendered. */
  visibleTabIds?: Set<SettingsTabId>;
}

export function SettingsTabs({ activeTab, onTabChange, visibleTabIds }: SettingsTabsProps) {
  const { t } = useTranslation();
  const sections = getSettingsSections().filter(
    (tab) => !visibleTabIds || visibleTabIds.has(tab.id),
  );

  // One tab stop for the whole list; arrows move within it and show the
  // section right away, as a vertical tab list is expected to behave.
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    const index = sections.findIndex((tab) => tab.id === activeTab);
    if (index === -1) return;
    e.preventDefault();
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? sections.length - 1
          : (index + (e.key === "ArrowDown" ? 1 : -1) + sections.length) % sections.length;
    const target = sections[next];
    if (!target) return;
    onTabChange(target.id);
    document.getElementById(settingsTabId(target.id))?.focus();
  };

  return (
    <nav
      aria-label={t("settings.title", "Settings")}
      className="w-56 shrink-0 py-2 px-2 overflow-y-auto scrollbar-thin"
      style={{ borderRight: "1px solid var(--border)" }}
    >
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label={t("settings.title", "Settings")}
        onKeyDown={handleKeyDown}
        className="space-y-0.5"
      >
        {sections.map((tab) => {
          const label = t(tab.labelKey);
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={settingsTabId(tab.id)}
              aria-selected={selected}
              aria-controls={SETTINGS_PANEL_ID}
              tabIndex={selected ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              title={label}
              className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors before:absolute before:left-0 before:top-2 before:bottom-2 before:w-0.5 before:rounded-full ${
                selected
                  ? "bg-foreground/10 text-foreground font-medium before:bg-primary"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground before:bg-transparent"
              }`}
            >
              <span aria-hidden="true" className="flex shrink-0">
                {tab.icon}
              </span>
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
