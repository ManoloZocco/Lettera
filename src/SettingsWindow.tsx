import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { usePlatform } from "@/hooks/usePlatform";

import {
  SettingsTabs,
  getSettingsSections,
  type SettingsTabId,
} from "@/components/settings/SettingsTabs";
import {
  SettingsFooter,
  SettingsSearchInput,
  SettingsSearchProvider,
  useVisibleSettingsTabs,
} from "@/components/settings/shared";
import { useTheme } from "@/hooks/useTheme";

export default function SettingsWindow() {
  const { t } = useTranslation();
  useTheme(); // Apply theme to settings window
  const platform = usePlatform();
  const isMac = platform === "macos";

  const [activeTab, setActiveTab] = useState<SettingsTabId>("appearance");
  const [query, setQuery] = useState("");

  const sections = useMemo(() => getSettingsSections(), []);
  const visibleTabIds = useVisibleSettingsTabs(query);

  // Derive the effective tab: if the chosen one has been filtered out, fall
  // back to the first visible tab without mutating state.
  const effectiveActiveTab = visibleTabIds.has(activeTab)
    ? activeTab
    : sections.find((s) => visibleTabIds.has(s.id))?.id ?? activeTab;

  const activeTabDef = sections.find((tab) => tab.id === effectiveActiveTab);
  const ActiveSection = activeTabDef?.Component;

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

        {isMac && <div className="w-[74px] shrink-0" />}
      </div>

      {/* Search bar */}
      <div
        className="flex items-center gap-2 px-4 py-2 shrink-0 bg-muted/10"
        style={{ borderBottom: "1px solid var(--border)", pointerEvents: "auto" }}
      >
        <div className="w-full max-w-sm">
          <SettingsSearchInput value={query} onChange={setQuery} />
        </div>
      </div>

      {/* Body */}
      <SettingsSearchProvider query={query}>
        <div className="flex flex-1 min-h-0">
          <SettingsTabs
            activeTab={effectiveActiveTab}
            onTabChange={setActiveTab}
            visibleTabIds={visibleTabIds}
          />
          <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
            {ActiveSection ? (
              <ActiveSection />
            ) : (
              <p className="text-sm text-muted-foreground italic">
                {query
                  ? t("settings.search.noResults", "No settings match your search")
                  : t("settings.comingSoon")}
              </p>
            )}
          </div>
        </div>
      </SettingsSearchProvider>

      <SettingsFooter />
    </div>
  );
}
