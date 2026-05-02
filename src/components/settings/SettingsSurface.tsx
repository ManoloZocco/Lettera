import { useMemo, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { X, GripHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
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

interface SettingsSurfaceProps {
  className?: string;
  onClose?: () => void;
  showCloseButton?: boolean;
  titlebarInset?: boolean;
  onHeaderMouseDown?: (event: MouseEvent<HTMLDivElement>) => void;
  initialTab?: SettingsTabId;
}

export function SettingsSurface({
  className,
  onClose,
  showCloseButton = true,
  titlebarInset = false,
  onHeaderMouseDown,
  initialTab = "appearance",
}: SettingsSurfaceProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [query, setQuery] = useState("");

  const sections = useMemo(() => getSettingsSections(), []);
  const visibleTabIds = useVisibleSettingsTabs(query);

  // Derive the effective tab: if the chosen one has been filtered out by the
  // current search, fall back to the first visible tab. Computing this on
  // render avoids cascading renders.
  const effectiveActiveTab = visibleTabIds.has(activeTab)
    ? activeTab
    : sections.find((s) => visibleTabIds.has(s.id))?.id ?? activeTab;

  const activeTabDef = sections.find((tab) => tab.id === effectiveActiveTab);
  const ActiveSection = activeTabDef?.Component;

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-background/95", className)}>
      <div
        onMouseDown={onHeaderMouseDown}
        className={cn(
          "flex items-center gap-3 px-4 py-2 shrink-0 group",
          titlebarInset && "pl-[88px]",
        )}
        style={{
          borderBottom: "1px solid var(--border)",
          backgroundColor: "rgba(0,0,0,0.02)",
        }}
      >
        <div className="flex items-center gap-3 h-full min-w-0 cursor-grab active:cursor-grabbing">
          <GripHorizontal
            size={14}
            className="text-muted-foreground/50 group-hover:text-muted-foreground transition-colors shrink-0"
          />
          <h2 className="text-xs font-medium text-foreground uppercase tracking-wider select-none whitespace-nowrap truncate">
            {t("settings.title", "Settings")}
            {activeTabDef && <> — {t(activeTabDef.labelKey)}</>}
          </h2>
        </div>
        <div className="ml-auto w-full max-w-[260px]">
          <SettingsSearchInput value={query} onChange={setQuery} />
        </div>
        {showCloseButton && onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-md border border-border/60 bg-background/70 hover:bg-foreground/5 transition-colors text-muted-foreground hover:text-foreground shrink-0"
            aria-label={t("settings.close")}
            title={t("settings.close")}
          >
            <X size={16} />
          </button>
        )}
      </div>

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
    </div>
  );
}
