import { Fragment, useEffect, useRef, type ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export interface PointContextMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  /** Draws a separator above the item. */
  separatorBefore?: boolean;
}

interface PointContextMenuProps {
  /** Viewport coordinates of the right-click (or of the row, for the keyboard). */
  x: number;
  y: number;
  items: PointContextMenuItem[];
  /** Name read out when the menu opens. */
  label: string;
  /** Called when the menu closes without an item having been chosen. */
  onClose: () => void;
}

/**
 * A context menu opened at a point, with the behaviour of a real menu: role
 * and arrow keys from Radix, Escape to close, and focus handed back to
 * whatever had it when the menu opened.
 *
 * Radix has no "open a menu at these coordinates" primitive, so the menu hangs
 * off an empty anchor fixed at the point.
 */
export function PointContextMenu({ x, y, items, label, onClose }: PointContextMenuProps) {
  const opener = useRef<HTMLElement | null>(
    typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null,
  );
  const chosen = useRef(false);

  // The menu is mounted open and unmounted by the owner; make sure the opener
  // is still there to take the focus back when that happens.
  useEffect(() => {
    const target = opener.current;
    return () => {
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, []);

  return (
    <DropdownMenu.Root
      open
      onOpenChange={(open) => {
        if (!open && !chosen.current) onClose();
      }}
    >
      <DropdownMenu.Trigger asChild>
        <span
          aria-hidden="true"
          style={{ position: "fixed", left: x, top: y, width: 0, height: 0, pointerEvents: "none" }}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          aria-label={label}
          align="start"
          side="bottom"
          sideOffset={0}
          collisionPadding={8}
          // Focus goes back through the effect above, not to the anchor.
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="z-(--z-popover) min-w-[160px] rounded-lg border border-border bg-popover py-1 text-xs shadow-lg"
        >
          {items.map((item) => (
            <Fragment key={item.key}>
              {item.separatorBefore && (
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
              )}
              <DropdownMenu.Item
                onSelect={() => {
                  chosen.current = true;
                  item.onSelect();
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left outline-hidden transition-colors",
                  "data-[highlighted]:bg-foreground/5",
                  item.danger
                    ? "text-destructive data-[highlighted]:bg-destructive/10"
                    : "text-muted-foreground data-[highlighted]:text-foreground",
                )}
              >
                {item.icon}
                {item.label}
              </DropdownMenu.Item>
            </Fragment>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
