import { useTranslation } from "react-i18next";
import { getSettingsSections, type SettingsTabId } from "./settings-sections";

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
