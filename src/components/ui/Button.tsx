import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "destructive-solid";

export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-lg";

const VARIANTS: Record<ButtonVariant, string> = {
  /** The one action a surface is for: Save, Add, Got it. */
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  /** A quiet alternative next to a primary: Cancel. */
  secondary: "bg-foreground/10 text-muted-foreground hover:bg-foreground/20 hover:text-foreground",
  /** An action with a visible edge: Import, Browse, Check for updates. */
  outline: "border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
  /** No edge until hovered: toolbar and row actions, mostly icon-only. */
  ghost: "text-muted-foreground hover:bg-foreground/10 hover:text-foreground",
  /** An action that removes or resets something. */
  destructive: "border border-destructive/40 text-destructive hover:bg-destructive/10",
  /** The same, as the confirming button of a dialog. */
  "destructive-solid": "bg-destructive text-destructive-foreground hover:bg-destructive/90",
};

// 24px is the smallest target (WCAG 2.5.8); every size meets it.
const SIZES: Record<ButtonSize, string> = {
  sm: "h-6 px-2 text-caption",
  md: "h-7 px-2.5 text-caption",
  lg: "h-8 px-3 text-xs",
  icon: "h-6 w-6",
  "icon-lg": "h-8 w-8",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/**
 * The app's button. Icon-only sizes need an `aria-label`: the visible icon is
 * not a name.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "outline", size = "md", type = "button", className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
});
