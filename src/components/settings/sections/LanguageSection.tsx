import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";

const BUNDLED_LANGUAGES = [
  { code: "it", name: "Italiano" },
  { code: "en", name: "English" },
];

export function LanguageSection() {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.settings.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const syncFolder = useAppStore((s) => s.settings.syncFolder);

  const handleChange = (lang: string) => {
    setLanguage(lang);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-1">
          {t("settings.language.title")}
        </h3>
        <p className="text-[11px] text-foreground-secondary/60 mb-4">
          {t("settings.language.description")}
        </p>

        <div className="space-y-1">
          {BUNDLED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => handleChange(lang.code)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                language === lang.code
                  ? "bg-accent/10 text-accent font-medium"
                  : "text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {lang.name}
            </button>
          ))}
        </div>
      </div>

      {/* Community translations info */}
      <div>
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-1">
          {t("settings.language.community")}
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          {syncFolder
            ? t("settings.language.communityDesc")
            : t("settings.language.noSyncFolder")}
        </p>
      </div>
    </div>
  );
}
