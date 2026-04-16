import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const PRESET_COLORS = [
  "#ffffff", "#f8fafc", "#f1f5f9", "#e2e8f0", "#cbd5e1", "#94a3b8",
  "#000000", "#0f172a", "#1e293b", "#334155", "#475569", "#64748b",
  "#ef4444", "#f97316", "#f59e0b", "#84cc16", "#22c55e", "#10b981",
  "#06b6d4", "#0ea5e9", "#3b82f6", "#6366f1", "#8b5cf6", "#d946ef",
  "#f43f5e", "#e11d48", "#ea580c", "#d97706", "#65a30d", "#16a34a",
];

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  className?: string;
}

export function ColorPicker({ value, onChange, className }: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [hexInput, setHexInput] = useState(value);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the hex input to match the committed value whenever the picker closes
      setHexInput(value);
      return;
    }

    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open, value]);

  const handleHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setHexInput(val);

    // Quick regex for a valid hex
    if (/^#[0-9A-Fa-f]{6}$/i.test(val) || /^#[0-9A-Fa-f]{3}$/i.test(val)) {
      onChange(val);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "w-6 h-6 rounded-md cursor-pointer border border-border shrink-0 shadow-sm transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 focus:ring-offset-background",
          className
        )}
        style={{ backgroundColor: value }}
      />

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute z-50 left-0 mt-2 p-3 bg-background border border-border rounded-lg shadow-xl w-[220px]"
          >
            {/* Hex Input */}
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-mono text-muted-foreground w-8">HEX</span>
              <input
                type="text"
                value={hexInput}
                onChange={handleHexChange}
                className="flex-1 bg-foreground/5 border border-border rounded-md px-2 py-1 text-xs font-mono text-foreground focus:outline-none focus:border-primary"
                spellCheck={false}
              />
            </div>

            {/* Swatches Grid */}
            <div className="grid grid-cols-6 gap-1.5">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={color}
                  onClick={() => {
                    onChange(color);
                    setHexInput(color);
                  }}
                  className={cn(
                    "w-6 h-6 rounded-md border hover:border-foreground/30 transition-all flex items-center justify-center",
                    value.toLowerCase() === color.toLowerCase()
                      ? "border-primary scale-110 shadow-sm z-10"
                      : "border-border/50"
                  )}
                  style={{ backgroundColor: color }}
                >
                  {value.toLowerCase() === color.toLowerCase() && (
                    <Check
                      size={12}
                      className={color.toLowerCase() === "#ffffff" || color.toLowerCase() === "#f8fafc" ? "text-black" : "text-white"}
                      style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.5))" }}
                    />
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
