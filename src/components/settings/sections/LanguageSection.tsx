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
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);
  const communityLanguages = useAppStore((s) => s.communityLanguages);

  const handleChange = (lang: string) => {
    setLanguage(lang);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
          {t("settings.language.title")}
        </h3>
        <p className="text-caption text-muted-foreground mb-4">
          {t("settings.language.description")}
        </p>

        <div role="group" aria-label={t("settings.language.title")} className="space-y-1">
          {BUNDLED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              lang={lang.code}
              aria-pressed={language === lang.code}
              onClick={() => handleChange(lang.code)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                language === lang.code
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {lang.name}
            </button>
          ))}
        </div>
      </div>

      {/* Community translations */}
      <div>
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
          {t("settings.language.community")}
        </h3>
        <p className="text-caption text-muted-foreground">
          {vaultFolder
            ? t("settings.language.communityLocationVault")
            : t("settings.language.communityLocationConfig")}
        </p>
        {communityLanguages.length === 0 && (
          <p className="text-caption text-muted-foreground mt-1">
            {t("settings.language.communityEmpty")}
          </p>
        )}

        {communityLanguages.length > 0 && (
          <div className="space-y-1 mt-3">
            {communityLanguages.map((lang) => (
              <button
                key={lang.code}
                type="button"
                lang={lang.code}
                aria-pressed={language === lang.code}
                onClick={() => handleChange(lang.code)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  language === lang.code
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                }`}
              >
                {lang.name}
                <span aria-hidden="true" className="ml-auto text-caption uppercase text-muted-foreground">
                  {lang.code}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
