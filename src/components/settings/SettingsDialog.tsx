import { useAppStore } from "@/stores/app-store";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { X, Monitor, Sun, Moon, BookOpen, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export function SettingsDialog() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  return (
    <AnimatePresence>
      {settingsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setSettingsOpen(false)}
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-lg bg-background rounded-xl border border-border shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h2 className="text-sm font-medium text-foreground">Settings</h2>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
                aria-label="Close settings"
              >
                <X size={16} />
              </button>
            </div>

            {/* Content */}
            <div className="px-5 py-4 space-y-6">
              <AppearanceSection />
              <EditorSection />
              <GeneralSection />
              <AboutSection />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function AppearanceSection() {
  const { themeMode, setThemeMode } = useTheme();

  const themes: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: "auto", label: "Auto", icon: <Monitor size={16} /> },
    { value: "light", label: "Light", icon: <Sun size={16} /> },
    { value: "dark", label: "Dark", icon: <Moon size={16} /> },
    { value: "sepia", label: "Sepia", icon: <BookOpen size={16} /> },
  ];

  return (
    <div>
      <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
        Appearance
      </h3>
      <div className="grid grid-cols-4 gap-2">
        {themes.map((theme) => (
          <button
            key={theme.value}
            onClick={() => setThemeMode(theme.value)}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-colors ${
              themeMode === theme.value
                ? "border-accent bg-accent/10 text-accent"
                : "border-border text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
            }`}
          >
            {theme.icon}
            <span className="text-xs">{theme.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function EditorSection() {
  const fontSize = useAppStore((s) => s.settings.fontSize);
  const setFontSize = useAppStore((s) => s.setFontSize);
  const spellcheck = useAppStore((s) => s.settings.spellcheck);
  const setSpellcheck = useAppStore((s) => s.setSpellcheck);

  const clampedSize = Math.max(12, Math.min(28, fontSize));

  return (
    <div>
      <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
        Editor
      </h3>
      <div className="space-y-4">
        {/* Font size */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-foreground">Font size</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFontSize(Math.max(12, clampedSize - 1))}
              className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary"
              aria-label="Decrease font size"
            >
              <Minus size={14} />
            </button>
            <span className="text-sm text-foreground tabular-nums w-8 text-center">
              {clampedSize}
            </span>
            <button
              onClick={() => setFontSize(Math.min(28, clampedSize + 1))}
              className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary"
              aria-label="Increase font size"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* Spellcheck */}
        <label className="flex items-center justify-between cursor-pointer group">
          <span className="text-sm text-foreground">Spellcheck</span>
          <button
            role="switch"
            aria-checked={spellcheck}
            onClick={() => setSpellcheck(!spellcheck)}
            className={`relative w-9 h-5 rounded-full transition-colors ${
              spellcheck ? "bg-accent" : "bg-foreground/20"
            }`}
          >
            <motion.div
              animate={{ x: spellcheck ? 18 : 2 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
            />
          </button>
        </label>
      </div>
    </div>
  );
}

function GeneralSection() {
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const setSkipStartScreen = useAppStore((s) => s.setSkipStartScreen);

  return (
    <div>
      <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
        General
      </h3>
      <label className="flex items-center justify-between cursor-pointer group">
        <span className="text-sm text-foreground">Skip start screen</span>
        <button
          role="switch"
          aria-checked={skipStartScreen}
          onClick={() => setSkipStartScreen(!skipStartScreen)}
          className={`relative w-9 h-5 rounded-full transition-colors ${
            skipStartScreen ? "bg-accent" : "bg-foreground/20"
          }`}
        >
          <motion.div
            animate={{ x: skipStartScreen ? 18 : 2 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
          />
        </button>
      </label>
    </div>
  );
}

function AboutSection() {
  return (
    <div>
      <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
        About
      </h3>
      <p className="text-sm text-foreground-secondary">
        Lettera v0.1.0
      </p>
      <p className="text-xs text-foreground-secondary/50 mt-1">
        A premium markdown editor for those who love to write.
      </p>
    </div>
  );
}
