import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { FileText, X } from "lucide-react";
import { NEW_FILE } from "@/lib/path-utils";
import { cn } from "@/lib/utils";

interface PaneTabBarProps {
  paneIndex: 0 | 1;
}

/**
 * Mini tab bar rendered inside each split pane.
 * Shows only when the pane has more than one tab.
 */
export function PaneTabBar({ paneIndex }: PaneTabBarProps) {
  const { t } = useTranslation();
  const pane = useAppStore((s) => s.panes[paneIndex]);
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const setActivePaneIndex = useAppStore((s) => s.setActivePaneIndex);
  const switchTab = useAppStore((s) => s.switchTab);
  const closeTab = useAppStore((s) => s.safeCloseTab);

  const handleTabClick = useCallback(
    (tabId: string) => {
      // Make this pane active first, then switch tab
      if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
      switchTab(tabId);
    },
    [activePaneIndex, paneIndex, setActivePaneIndex, switchTab],
  );

  // Only show when pane has ≥2 tabs
  if (pane.tabs.length < 2) return null;

  return (
    <div className="pane-tab-bar">
      {pane.tabs.map((tab) => {
        const isActive = tab.id === pane.activeTabId;
        const isNew = tab.path === NEW_FILE;

        return (
          <div
            key={tab.id}
            onClick={() => handleTabClick(tab.id)}
            className={cn(
              "pane-tab",
              isActive && "pane-tab-active",
            )}
          >
            <FileText size={10} className="shrink-0 opacity-50" />
            <span className="truncate">{isNew ? t("editor.untitled") : tab.title}</span>
            {tab.isUnsaved && (
              <span className="w-1 h-1 rounded-full bg-foreground/30 shrink-0" />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
                closeTab(tab.id);
              }}
              className="pane-tab-close"
              aria-label={t("tabs.closeTab", { title: tab.title })}
            >
              <X size={10} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
