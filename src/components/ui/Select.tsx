import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
  className?: string;
  buttonClassName?: string;
}

export function Select({ value, onChange, options, className, buttonClassName }: SelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={ref} className={cn("relative", open && "z-50", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "w-full flex items-center justify-between text-xs bg-background border border-border rounded-md px-2 py-1.5 text-foreground hover:border-primary transition-colors focus:outline-none focus:border-primary focus:ring-1 focus:ring-ring",
          buttonClassName
        )}
      >
        <span className="truncate">{selectedOption?.label ?? value}</span>
        <ChevronDown size={14} className={cn("text-muted-foreground transition-transform shrink-0 ml-2", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute z-50 mt-1 w-full min-w-[140px] bg-background border border-border rounded-md shadow-lg overflow-hidden"
          >
            <div className="max-h-60 overflow-y-auto scrollbar-auto-hide p-1 space-y-0.5">
              {options.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-sm transition-colors",
                    opt.value === value
                      ? "bg-accent text-accent-foreground font-medium"
                      : "text-foreground hover:bg-foreground/5"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.value === value && <Check size={12} className="shrink-0 ml-2 text-accent-foreground" />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
