import { useAppStore } from "@/stores/app-store";
import { motion } from "framer-motion";

const SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors ${
        checked ? "bg-accent" : "bg-foreground/20"
      }`}
    >
      <motion.div
        animate={{ x: checked ? 18 : 2 }}
        transition={SPRING}
        className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
      />
    </button>
  );
}

export function AboutSection() {
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const setSkipStartScreen = useAppStore((s) => s.setSkipStartScreen);

  return (
    <div className="space-y-6">
      {/* General settings grouped here */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-foreground">Skip start screen</span>
          <Toggle checked={skipStartScreen} onChange={setSkipStartScreen} />
        </div>
      </div>

      {/* About info */}
      <div className="pt-4 border-t border-border">
        <p className="text-sm text-foreground-secondary">Lettera v0.1.0</p>
        <p className="text-xs text-foreground-secondary/50 mt-1">
          A premium markdown editor for those who love to write.
        </p>
      </div>
    </div>
  );
}
