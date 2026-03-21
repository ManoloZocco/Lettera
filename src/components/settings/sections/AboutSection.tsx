import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { Toggle, SettingRow } from "../shared";

export function AboutSection() {
  const { t } = useTranslation();
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const setSkipStartScreen = useAppStore((s) => s.setSkipStartScreen);

  return (
    <div className="space-y-6">
      {/* General settings */}
      <SettingRow label={t("settings.about.skipStartScreen")}>
        <Toggle checked={skipStartScreen} onChange={setSkipStartScreen} />
      </SettingRow>

      {/* About info */}
      <div className="pt-4 border-t border-border">
        <p className="text-sm text-foreground-secondary">{t("app.version")}</p>
        <p className="text-xs text-foreground-secondary/50 mt-1">
          {t("app.tagline")}
        </p>
      </div>
    </div>
  );
}
