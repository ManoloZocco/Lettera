import { useMemo, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { X, GripHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { SettingsTabs } from "./SettingsTabs";
import { SETTINGS_PANEL_ID, settingsTabId } from "./settings-tab-ids";
import { getSettingsSections, type SettingsTabId } from "./settings-sections";
import { useVisibleSettingsTabs } from "./settings-search";
import {
  SettingsFooter,
  SettingsSearchInput,
  SettingsSearchProvider,
} from "./shared";

interface SettingsSurfaceProps {
  className?: string;
  onClose?: () => void;
  showCloseButton?: boolean;
  titlebarInset?: boolean;
  onHeaderMouseDown?: (event: MouseEvent<HTMLDivElement>) => void;
  initialTab?: SettingsTabId;
  /** Lets the surface be moved from the keyboard; the mouse path is the drag. */
  onMove?: (dx: number, dy: number) => void;
}

export function SettingsSurface({
  className,
  onClose,
  showCloseButton = true,
  titlebarInset = false,
  onHeaderMouseDown,
  initialTab = "general",
  onMove,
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
    <div className={cn("flex h-full min-h-0 flex-col bg-background", className)}>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- header starts a window drag */}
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
          {onMove ? (
            <button
              type="button"
              aria-label={t("settings.moveWindow")}
              title={t("settings.moveWindow")}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 80 : 20;
                const delta: Record<string, [number, number]> = {
                  ArrowLeft: [-step, 0],
                  ArrowRight: [step, 0],
                  ArrowUp: [0, -step],
                  ArrowDown: [0, step],
                };
                const move = delta[e.key];
                if (!move) return;
                e.preventDefault();
                onMove(move[0], move[1]);
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            >
              <GripHorizontal size={14} aria-hidden="true" />
            </button>
          ) : (
            <GripHorizontal
              size={14}
              aria-hidden="true"
              className="text-muted-foreground group-hover:text-muted-foreground transition-colors shrink-0"
            />
          )}
          <h2
            id="settings-heading"
            className="text-xs font-medium text-foreground uppercase tracking-wider select-none whitespace-nowrap truncate"
          >
            {t("settings.title", "Settings")}
            {activeTabDef && <> — {t(activeTabDef.labelKey)}</>}
          </h2>
        </div>
        <div className="ml-auto w-full max-w-[260px]">
          <SettingsSearchInput value={query} onChange={setQuery} />
        </div>
        {showCloseButton && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border border-border/60 bg-background/70 hover:bg-foreground/5 transition-colors text-muted-foreground hover:text-foreground shrink-0"
            aria-label={t("settings.close")}
            title={t("settings.close")}
          >
            <X size={16} aria-hidden="true" />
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
          <div
            role="tabpanel"
            id={SETTINGS_PANEL_ID}
            aria-labelledby={activeTabDef ? settingsTabId(activeTabDef.id) : undefined}
            aria-label={activeTabDef ? undefined : t("settings.title", "Settings")}
            // Focusable so a section with no controls can still be scrolled
            // from the keyboard.
            tabIndex={0}
            className="flex-1 overflow-y-auto p-5 scrollbar-thin focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]"
          >
            {ActiveSection ? (
              <ActiveSection />
            ) : (
              <p role="status" className="text-sm text-muted-foreground italic">
                {t("settings.search.noResults", "No settings match your search")}
              </p>
            )}
          </div>
        </div>
      </SettingsSearchProvider>

      <SettingsFooter />
    </div>
  );
}
