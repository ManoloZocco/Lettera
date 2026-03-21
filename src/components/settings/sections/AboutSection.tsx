import { useAppStore } from "@/stores/app-store";
import { Toggle, SettingRow } from "../shared";

export function AboutSection() {
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const setSkipStartScreen = useAppStore((s) => s.setSkipStartScreen);

  return (
    <div className="space-y-6">
      {/* General settings */}
      <SettingRow label="Skip start screen">
        <Toggle checked={skipStartScreen} onChange={setSkipStartScreen} />
      </SettingRow>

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
