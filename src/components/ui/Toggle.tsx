import { motion } from "framer-motion";
import { useField } from "./field-context";

const SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

/**
 * An on/off switch. Named by the setting row that holds it, or by `label`.
 * The off track carries a border and a filled thumb so the state reads
 * without relying on a faint tint (WCAG 1.4.11).
 */
export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Shown but not operable: the setting depends on something not set yet. */
  disabled?: boolean;
  /** Accessible name when the toggle is not inside a setting row. */
  label?: string;
}) {
  const row = useField();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={label ? undefined : row?.labelId}
      aria-describedby={row?.descriptionId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-6 shrink-0 rounded-full border-2 transition-colors ${
        checked ? "bg-primary border-primary" : "bg-transparent border-muted-foreground"
      } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
    >
      <motion.span
        animate={{ x: checked ? 19 : 3 }}
        transition={SPRING}
        className={`absolute top-[3px] left-0 block w-3.5 h-3.5 rounded-full shadow-sm ${
          checked ? "bg-primary-foreground" : "bg-muted-foreground"
        }`}
      />
    </button>
  );
}
