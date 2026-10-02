import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";

/**
 * The one switch that decides where the configuration lives, and therefore
 * whether it follows the app or the vault.
 *
 * Without a vault the second option would be a promise the app cannot keep,
 * so it is offered disabled with the reason in plain sight.
 *
 * It lives with the vault rather than with sync: keeping per-vault settings
 * is useful on a single device, and it used to appear only while sync ran.
 */
export function ConfigLocationChoice() {
  const { t } = useTranslation();
  const configLocation = useAppStore((s) => s.settings.configLocation);
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);
  const setConfigLocation = useAppStore((s) => s.setConfigLocation);

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-caption text-muted-foreground">
        {t("settings.configLocation.label")}
      </legend>
      {(["app", "vault"] as const).map((option) => (
        <label
          key={option}
          className={
            "flex items-center gap-2 " +
            (option === "vault" && !vaultFolder ? "opacity-50" : "cursor-pointer")
          }
        >
          <input
            type="radio"
            name="configLocation"
            value={option}
            checked={configLocation === option}
            disabled={option === "vault" && !vaultFolder}
            onChange={() => setConfigLocation(option)}
            aria-describedby="config-location-desc"
            className="accent-primary"
          />
          <span className="text-xs text-foreground">
            {t(`settings.configLocation.${option}`)}
          </span>
        </label>
      ))}
      <p id="config-location-desc" className="text-caption text-muted-foreground">
        {vaultFolder
          ? t("settings.configLocation.description")
          : t("settings.configLocation.needsVault")}
      </p>
    </fieldset>
  );
}
