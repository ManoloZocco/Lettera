import type { Editor } from "@tiptap/react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useTranslation } from "react-i18next";
import {
  Pilcrow,
  Heading1, Heading2, Heading3,
  List, ListOrdered, CheckSquare,
  Quote, Code,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  turnInto,
  getCurrentBlockType,
  isSameBlockType,
  type TurnIntoTarget,
  type CurrentBlockType,
} from "@/lib/turn-into";

interface TurnIntoMenuProps {
  editor: Editor;
  trigger: React.ReactNode;
  /** Where the dropdown opens relative to the trigger. */
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Called after a successful conversion — useful for the caller to refocus the editor. */
  onConverted?: () => void;
  /** Called when the menu opens (true) or closes (false). Lets the caller pin
   * surrounding UI (e.g. keep a hover-anchored handle visible) while open. */
  onOpenChange?: (open: boolean) => void;
  /** Override for the "current block type" used to highlight the active row.
   * When omitted, the type is inferred from the editor's selection. Pass an
   * explicit value when the menu represents a specific block (e.g. the one
   * hovered by the BlockHandle) rather than the cursor position. */
  currentBlockType?: CurrentBlockType;
  /** Apply the conversion to this explicit range. When set, the menu does not
   * rely on the editor's current selection — important when the menu is
   * anchored to a block other than where the cursor is. */
  targetRange?: { from: number; to: number };
}

interface TargetEntry {
  target: TurnIntoTarget;
  labelKey: string;
  fallback: string;
  Icon: React.ElementType;
}

const TARGETS: readonly TargetEntry[] = [
  { target: { kind: "paragraph" },             labelKey: "toolbar.paragraph",   fallback: "Paragraph",     Icon: Pilcrow },
  { target: { kind: "heading", level: 1 },     labelKey: "toolbar.h1",          fallback: "Heading 1",     Icon: Heading1 },
  { target: { kind: "heading", level: 2 },     labelKey: "toolbar.h2",          fallback: "Heading 2",     Icon: Heading2 },
  { target: { kind: "heading", level: 3 },     labelKey: "toolbar.h3",          fallback: "Heading 3",     Icon: Heading3 },
  { target: { kind: "bulletList" },            labelKey: "toolbar.bulletList",  fallback: "Bullet list",   Icon: List },
  { target: { kind: "orderedList" },           labelKey: "toolbar.orderedList", fallback: "Numbered list", Icon: ListOrdered },
  { target: { kind: "taskList" },              labelKey: "toolbar.taskList",    fallback: "Task list",     Icon: CheckSquare },
  { target: { kind: "blockquote" },            labelKey: "toolbar.blockquote",  fallback: "Quote",         Icon: Quote },
  { target: { kind: "codeBlock" },             labelKey: "toolbar.codeBlock",   fallback: "Code block",    Icon: Code },
] as const;

export function TurnIntoMenu({
  editor,
  trigger,
  side = "bottom",
  align = "start",
  onConverted,
  onOpenChange,
  currentBlockType,
  targetRange,
}: TurnIntoMenuProps) {
  const { t } = useTranslation();
  const current = currentBlockType ?? getCurrentBlockType(editor);

  const handleSelect = (target: TurnIntoTarget) => {
    // Apply the conversion FIRST, then refocus. Calling focus() before
    // turnInto would re-sync the PM selection from the DOM (which is now
    // somewhere inside the dropdown portal), wiping out targetRange.
    const ok = turnInto(editor, target, targetRange ? { range: targetRange } : undefined);
    if (ok) {
      editor.commands.focus();
      onConverted?.();
    }
  };

  return (
    <DropdownMenu.Root onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={side}
          align={align}
          sideOffset={4}
          className="z-(--z-popover) min-w-[200px] rounded-lg border border-border bg-popover py-1 shadow-lg"
          // The bubble toolbar swallows mousedown to keep selection;
          // Radix calls preventDefault for us on item activation, so the
          // editor selection survives the dropdown round-trip.
        >
          <DropdownMenu.Label className="px-3 py-1 text-caption font-medium uppercase tracking-wide text-muted-foreground">
            {t("turnInto.label", "Turn into")}
          </DropdownMenu.Label>

          <DropdownMenu.RadioGroup
            value={TARGETS.find((entry) => isSameBlockType(current, entry.target))?.labelKey}
            onValueChange={(key) => {
              const entry = TARGETS.find((e) => e.labelKey === key);
              if (entry) handleSelect(entry.target);
            }}
          >
            {TARGETS.map((entry) => (
              <DropdownMenu.RadioItem
                key={entry.labelKey}
                value={entry.labelKey}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer outline-hidden",
                  "text-muted-foreground data-[highlighted]:bg-foreground/5 data-[highlighted]:text-foreground",
                  "data-[state=checked]:text-foreground",
                )}
              >
                <entry.Icon size={14} aria-hidden="true" className="shrink-0" />
                <span className="flex-1">{t(entry.labelKey, entry.fallback)}</span>
                <DropdownMenu.ItemIndicator>
                  <Check size={12} aria-hidden="true" className="shrink-0 text-primary" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
