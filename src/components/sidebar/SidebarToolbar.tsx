import { useTranslation } from "react-i18next";
import {
  FilePlus,
  FolderPlus,
  ArrowDownUp,
  ChevronsDownUp,
  Check,
} from "lucide-react";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";
import type { SortMode } from "./FileTreeContext";

interface SidebarToolbarProps {
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  /** Omit to hide the collapse-all button (card view has no tree to collapse). */
  onCollapseAll?: () => void;
}

function ToolbarButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors shrink-0"
        >
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="bottom"
          sideOffset={4}
          className="z-50 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function SidebarToolbar({
  sortMode,
  onSortChange,
  onNewFile,
  onNewFolder,
  onCollapseAll,
}: SidebarToolbarProps) {
  const { t } = useTranslation();

  const sortOptions: { value: SortMode; labelKey: string; fallback: string }[] =
    [
      { value: "nameAsc", labelKey: "sidebar.sort.nameAsc", fallback: "Name (A → Z)" },
      { value: "nameDesc", labelKey: "sidebar.sort.nameDesc", fallback: "Name (Z → A)" },
      {
        value: "modifiedDesc",
        labelKey: "sidebar.sort.modifiedDesc",
        fallback: "Modified (newest first)",
      },
      {
        value: "modifiedAsc",
        labelKey: "sidebar.sort.modifiedAsc",
        fallback: "Modified (oldest first)",
      },
      { value: "size", labelKey: "sidebar.sort.size", fallback: "Size" },
    ];

  return (
    <Tooltip.Provider delayDuration={500}>
      <div className="flex items-center justify-end gap-0.5 px-2 pb-1">
        <ToolbarButton
          label={t("sidebar.toolbar.newFile", "New file")}
          onClick={onNewFile}
        >
          <FilePlus size={14} aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label={t("sidebar.toolbar.newFolder", "New folder")}
          onClick={onNewFolder}
        >
          <FolderPlus size={14} aria-hidden="true" />
        </ToolbarButton>

        <DropdownMenu.Root>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={t("sidebar.toolbar.sort", "Sort")}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors shrink-0 data-[state=open]:text-foreground data-[state=open]:bg-foreground/5"
                >
                  <ArrowDownUp size={14} aria-hidden="true" />
                </button>
              </DropdownMenu.Trigger>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                side="bottom"
                sideOffset={4}
                className="z-50 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
              >
                {t("sidebar.toolbar.sort", "Sort")}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="z-50 min-w-[180px] rounded-lg border border-border bg-popover py-1 shadow-lg"
            >
              {sortOptions.map((opt) => (
                <DropdownMenu.Item
                  key={opt.value}
                  onSelect={() => onSortChange(opt.value)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5 hover:text-foreground cursor-pointer outline-hidden",
                    sortMode === opt.value && "text-foreground",
                  )}
                >
                  <span className="w-3 shrink-0">
                    {sortMode === opt.value ? <Check size={12} aria-hidden="true" /> : null}
                  </span>
                  {t(opt.labelKey, opt.fallback)}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {onCollapseAll && (
          <ToolbarButton
            label={t("sidebar.toolbar.collapseAll", "Collapse all")}
            onClick={onCollapseAll}
          >
            <ChevronsDownUp size={14} aria-hidden="true" />
          </ToolbarButton>
        )}
      </div>
    </Tooltip.Provider>
  );
}
