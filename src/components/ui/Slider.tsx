import { cn } from "@/lib/utils";

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
  /** Name of what the slider sets; a range input without one is read as just "slider". */
  label?: string;
  /** Spoken value, when the bare number is not enough ("80%"). */
  valueText?: string;
  /** Shown but not operable: what it sets is switched off. */
  disabled?: boolean;
}

export function Slider({ value, min, max, step = 1, onChange, className, label, valueText, disabled = false }: SliderProps) {
  return (
    <div className={cn("relative flex items-center w-full h-5", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={valueText}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={cn(
          "w-full h-1.5 appearance-none bg-foreground/10 rounded-full outline-none disabled:opacity-40 disabled:cursor-not-allowed",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "[&::-webkit-slider-thumb]:appearance-none",
          "[&::-webkit-slider-thumb]:w-4",
          "[&::-webkit-slider-thumb]:h-4",
          "[&::-webkit-slider-thumb]:rounded-full",
          "[&::-webkit-slider-thumb]:bg-background",
          "[&::-webkit-slider-thumb]:border-2",
          "[&::-webkit-slider-thumb]:border-primary",
          "[&::-webkit-slider-thumb]:shadow-[0_2px_4px_rgba(0,0,0,0.1)]",
          "[&::-webkit-slider-thumb]:cursor-pointer",
          "[&::-webkit-slider-thumb]:transition-transform",
          "[&::-webkit-slider-thumb]:hover:scale-125",
          "[&::-webkit-slider-thumb]:active:scale-110",

          "[&::-moz-range-thumb]:w-4",
          "[&::-moz-range-thumb]:h-4",
          "[&::-moz-range-thumb]:rounded-full",
          "[&::-moz-range-thumb]:bg-background",
          "[&::-moz-range-thumb]:border-2",
          "[&::-moz-range-thumb]:border-primary",
          "[&::-moz-range-thumb]:shadow-md",
          "[&::-moz-range-thumb]:cursor-pointer",
          "[&::-moz-range-thumb]:transition-transform",
          "[&::-moz-range-thumb]:hover:scale-125",
          "[&::-moz-range-thumb]:active:scale-110"
        )}
      />
    </div>
  );
}
