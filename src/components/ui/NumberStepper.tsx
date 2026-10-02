import { Minus, Plus } from "lucide-react";
import { Button } from "./Button";
import { NumberField } from "./NumberField";

/**
 * A number nudged with − and +, the way the editor font size has always been
 * set. With `fieldLabel` the value in the middle is a field that can also be
 * typed into; without it, it is a read-out announced as it changes.
 */
export function NumberStepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = "",
  decreaseLabel,
  increaseLabel,
  fieldLabel,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  decreaseLabel: string;
  increaseLabel: string;
  fieldLabel?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        aria-label={decreaseLabel}
        className="disabled:opacity-40"
      >
        <Minus size={14} aria-hidden="true" />
      </Button>
      {fieldLabel ? (
        <NumberField
          label={fieldLabel}
          value={value}
          min={min}
          max={max}
          step={step}
          onCommit={onChange}
          className="h-6 w-12 px-1 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      ) : (
        <span role="status" className="w-12 text-center text-sm tabular-nums text-foreground">
          {value}
          {unit}
        </span>
      )}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onChange(clamp(value + step))}
        disabled={value >= max}
        aria-label={increaseLabel}
        className="disabled:opacity-40"
      >
        <Plus size={14} aria-hidden="true" />
      </Button>
    </div>
  );
}
