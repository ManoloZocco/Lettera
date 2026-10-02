import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A number typed into a field. The text is kept apart from the value so the
 * field can be emptied and retyped; a valid number is committed as it is typed,
 * and on leaving the field an empty or out-of-range text goes back to the last
 * good value instead of being left as it was.
 */
export function NumberField({
  value,
  onCommit,
  min,
  max,
  step,
  label,
  className,
}: {
  value: number;
  onCommit: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = parseInt(e.target.value, 10);
        if (!Number.isNaN(parsed)) onCommit(Math.min(max, Math.max(min, parsed)));
      }}
      onBlur={() => setDraft(null)}
      className={cn(
        "h-8 rounded-md border border-control bg-background px-2 text-xs tabular-nums text-foreground outline-hidden focus:border-primary",
        className,
      )}
    />
  );
}
