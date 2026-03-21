import { useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { SettingsTabs, type SettingsTabId } from "./SettingsTabs";
import { AppearanceSection } from "./sections/AppearanceSection";
import { EditorSection } from "./sections/EditorSection";
import { AboutSection } from "./sections/AboutSection";

const TAB_CONTENT: Record<SettingsTabId, React.ReactNode | null> = {
  appearance: <AppearanceSection />,
  editor: <EditorSection />,
  saving: null,
  shortcuts: null,
  snippets: null,
  statistics: null,
  language: null,
  export: null,
  about: <AboutSection />,
};

const TAB_TITLES: Record<SettingsTabId, string> = {
  appearance: "Appearance",
  editor: "Editor",
  saving: "Saving",
  shortcuts: "Shortcuts",
  snippets: "Snippets",
  statistics: "Statistics",
  language: "Language",
  export: "Export",
  about: "About",
};

export function SettingsDialog() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const [activeTab, setActiveTab] = useState<SettingsTabId>("appearance");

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
            className="relative z-10 w-full max-w-2xl h-[480px] bg-background rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
              <h2 className="text-sm font-medium text-foreground">
                {TAB_TITLES[activeTab]}
              </h2>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
                aria-label="Close settings"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body: tabs + content */}
            <div className="flex flex-1 min-h-0">
              <SettingsTabs activeTab={activeTab} onTabChange={setActiveTab} />
              <div className="flex-1 overflow-y-auto p-5">
                {TAB_CONTENT[activeTab] ?? (
                  <p className="text-sm text-foreground-secondary italic">
                    Coming soon
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
