import { useTranslation } from "react-i18next";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { ConfigLocationChoice } from "./ConfigLocationChoice";

export function VaultBlock() {
  const { t } = useTranslation();
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);
  const setVaultFolder = useAppStore((s) => s.setVaultFolder);

  const handlePickVault = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (selected) setVaultFolder(selected as string);
    } catch (err) {
      console.error("Vault folder picker failed:", err);
    }
  };

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        {t("settings.vaultData.vault")}
      </h3>
      <p className="text-[11px] text-muted-foreground">
        {t("settings.vaultData.vaultDesc")}
      </p>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={vaultFolder}
          aria-label={t("settings.vaultData.vault")}
          placeholder={t("settings.vaultData.noVault")}
          className="flex-1 h-8 px-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary"
          readOnly
        />
        <button
          type="button"
          onClick={handlePickVault}
          aria-label={`${t("common.browse")} — ${t("settings.vaultData.vault")}`}
          className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
        >
          <FolderOpen aria-hidden="true" size={12} />
          {t("common.browse")}
        </button>
      </div>

      {vaultFolder && (
        <button
          type="button"
          onClick={() => setVaultFolder("")}
          className="inline-flex h-6 items-center text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
        >
          {t("settings.vaultData.clearVault")}
        </button>
      )}

      <div className="pt-2">
        <ConfigLocationChoice />
      </div>
    </div>
  );
}
