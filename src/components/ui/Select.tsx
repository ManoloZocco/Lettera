import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string | number;
  label: string;
}

interface SelectProps {
  value: string | number;
  onChange: (value: string | number) => void;
  options: SelectOption[];
  /** Accessible name; the current value is read after it. */
  label?: string;
  /** Id of a visible element that names the select, used when there is one. */
  labelledBy?: string;
  className?: string;
  buttonClassName?: string;
}

/**
 * A single choice from a list. Built on a Radix menu with radio items so it
 * gets arrow keys, type-ahead, Escape and focus return for free, instead of
 * the hand-rolled popup of plain buttons it used to be.
 */
export function Select({
  value,
  onChange,
  options,
  label,
  labelledBy,
  className,
  buttonClassName,
}: SelectProps) {
  const selectedOption = options.find((o) => o.value === value) || options[0];

  return (
    <div className={cn("relative", className)}>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label={label}
            aria-labelledby={label ? undefined : labelledBy}
            className={cn(
              "w-full flex items-center justify-between text-xs bg-background border border-control rounded-md px-2 py-1.5 text-foreground hover:border-primary transition-colors focus:outline-none focus:border-primary focus:ring-1 focus:ring-ring",
              buttonClassName,
            )}
          >
            <span className="truncate">{selectedOption?.label ?? value}</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className="text-muted-foreground shrink-0 ml-2"
            />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-(--z-popover) min-w-[max(140px,var(--radix-dropdown-menu-trigger-width))] max-h-[min(15rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto scrollbar-auto-hide bg-background border border-border rounded-md shadow-lg p-1"
          >
            <DropdownMenu.RadioGroup
              value={String(value)}
              onValueChange={(next) => {
                const match = options.find((o) => String(o.value) === next);
                if (match) onChange(match.value);
              }}
            >
              {options.map((opt) => (
                <DropdownMenu.RadioItem
                  key={String(opt.value)}
                  value={String(opt.value)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-xs text-foreground outline-hidden transition-colors",
                    "data-[highlighted]:bg-foreground/10 data-[state=checked]:font-medium data-[state=checked]:text-primary",
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  <DropdownMenu.ItemIndicator>
                    <Check size={12} aria-hidden="true" className="shrink-0" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
