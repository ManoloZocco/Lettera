import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { X, GripHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  SettingsTabs,
  getSettingsSections,
  type SettingsTabId,
} from "./SettingsTabs";
import {
  SettingsFooter,
  SettingsSearchInput,
  SettingsSearchProvider,
  useVisibleSettingsTabs,
} from "./shared";

export function SettingsDialog() {
  const { t } = useTranslation();
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const [activeTab, setActiveTab] = useState<SettingsTabId>("appearance");
  const [query, setQuery] = useState("");
  const constraintsRef = useRef(null);

  const sections = useMemo(() => getSettingsSections(), []);
  const visibleTabIds = useVisibleSettingsTabs(query);

  // Derive the effective tab: if the chosen one has been filtered out by the
  // current search, fall back to the first visible tab. Computing this on
  // render (rather than via useEffect + setState) avoids cascading renders.
  const effectiveActiveTab = visibleTabIds.has(activeTab)
    ? activeTab
    : sections.find((s) => visibleTabIds.has(s.id))?.id ?? activeTab;

  const activeTabDef = sections.find((tab) => tab.id === effectiveActiveTab);
  const ActiveSection = activeTabDef?.Component;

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
        <div
          ref={constraintsRef}
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center"
        >
          <motion.div
            drag
            dragMomentum={false}
            dragConstraints={constraintsRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto relative w-full max-w-2xl h-[560px] bg-background/95 backdrop-blur-xl rounded-xl overflow-hidden flex flex-col"
            style={{
              x: 0,
              y: 0,
              boxShadow: "var(--shadow-deep)",
              border: "1px solid var(--border)",
            }}
          >
            {/* Header / Drag Handle */}
            <div
              className="flex items-center gap-3 px-4 py-2 shrink-0 group"
              style={{
                borderBottom: "1px solid var(--border)",
                backgroundColor: "rgba(0,0,0,0.02)",
              }}
            >
              <div className="flex items-center gap-3 cursor-grab active:cursor-grabbing h-full">
                <GripHorizontal
                  size={14}
                  className="text-muted-foreground/50 group-hover:text-muted-foreground transition-colors"
                />
                <h2 className="text-xs font-medium text-foreground uppercase tracking-wider select-none whitespace-nowrap">
                  {t("settings.title", "Settings")}
                  {activeTabDef && <> — {t(activeTabDef.labelKey)}</>}
                </h2>
              </div>
              <div className="ml-auto w-full max-w-[260px]">
                <SettingsSearchInput value={query} onChange={setQuery} />
              </div>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-md border border-border/60 bg-background/70 hover:bg-foreground/5 transition-colors text-muted-foreground hover:text-foreground shrink-0"
                aria-label={t("settings.close")}
                title={t("settings.close")}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body: tabs + content */}
            <SettingsSearchProvider query={query}>
              <div className="flex flex-1 min-h-0">
                <SettingsTabs
                  activeTab={effectiveActiveTab}
                  onTabChange={setActiveTab}
                  visibleTabIds={visibleTabIds}
                />
                <div className="flex-1 overflow-y-auto p-5 scrollbar-thin">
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
