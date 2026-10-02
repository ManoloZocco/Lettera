import * as RadixDialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Which stacking layer the dialog sits on (see the layers in globals.css). */
export type DialogLayer = "dialog" | "raised" | "top";

// Written out in full so Tailwind finds every class.
const LAYER_CLASS: Record<DialogLayer, { overlay: string; content: string }> = {
  dialog: { overlay: "z-(--z-dialog)", content: "z-(--z-dialog)" },
  raised: { overlay: "z-(--z-dialog-raised)", content: "z-(--z-dialog-raised)" },
  top: { overlay: "z-(--z-dialog-top)", content: "z-(--z-dialog-top)" },
};

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  /** Size, colour and layout of the panel itself. */
  className?: string;
  layer?: DialogLayer;
  /** Centred in the window, or hung from a fifth of the way down like a palette. */
  align?: "center" | "top";
  /** Called before Escape closes the dialog; `preventDefault()` keeps it open. */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
}

/**
 * The app's modal dialog: a title the dialog is named by, focus kept inside
 * and returned on close, Escape and a click outside to close, and the page
 * behind hidden from assistive technology. Put a `DialogTitle` in the content.
 */
export function Dialog({
  open,
  onOpenChange,
  children,
  className,
  layer = "dialog",
  align = "center",
  onEscapeKeyDown,
}: DialogProps) {
  const z = LAYER_CLASS[layer];
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <RadixDialog.Portal forceMount>
            <RadixDialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={cn("fixed inset-0 bg-black/30 backdrop-blur-sm", z.overlay)}
              />
            </RadixDialog.Overlay>
            <RadixDialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onEscapeKeyDown={onEscapeKeyDown}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className={cn(
                  "fixed left-1/2 w-full -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-background shadow-2xl focus:outline-hidden",
                  align === "center" ? "top-1/2 -translate-y-1/2" : "top-[20vh]",
                  z.content,
                  className,
                )}
              >
                {children}
              </motion.div>
            </RadixDialog.Content>
          </RadixDialog.Portal>
        )}
      </AnimatePresence>
    </RadixDialog.Root>
  );
}

/** The name of the dialog: required, even when it is hidden visually. */
export function DialogTitle({ className, ...props }: RadixDialog.DialogTitleProps) {
  return <RadixDialog.Title className={cn("text-sm font-medium text-foreground", className)} {...props} />;
}

/** Closes the dialog; wrap a button with `asChild` or use it as is. */
export function DialogClose(props: RadixDialog.DialogCloseProps) {
  return <RadixDialog.Close {...props} />;
}
