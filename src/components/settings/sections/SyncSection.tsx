import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSyncStore } from "@/stores/sync-store";
import { Copy, Check, Wifi } from "lucide-react";
import { toast } from "sonner";

export function SyncSection() {
  const { t } = useTranslation();
  const { status, loading, error, startSpace, joinSpace } = useSyncStore();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [spaceId, setSpaceId] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    await startSpace();
  };

  const handleJoin = async () => {
    if (!spaceId.trim()) return;
    await joinSpace(spaceId.trim());
  };

  const handleCopySpaceId = async () => {
    if (status.space_id) {
      await navigator.clipboard.writeText(status.space_id);
      setCopied(true);
      toast.success(t("settings.sync.copied", "Space ID copiato"));
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.sync.title", "Sincronizzazione P2P")}
        </h3>
        <p className="text-[11px] text-muted-foreground/60">
          {t(
            "settings.sync.description",
            "Sincronizza i tuoi documenti tra dispositivi tramite rete P2P crittografata. Nessuno server centrale."
          )}
        </p>
      </div>

      {!status.running ? (
        <div className="space-y-4">
          {/* Mode selector */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="syncMode"
                value="create"
                checked={mode === "create"}
                onChange={() => setMode("create")}
                className="accent-primary"
              />
              <span className="text-xs text-foreground">
                {t("settings.sync.createSpace", "Crea nuovo space")}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="syncMode"
                value="join"
                checked={mode === "join"}
                onChange={() => setMode("join")}
                className="accent-primary"
              />
              <span className="text-xs text-foreground">
                {t("settings.sync.joinSpace", "Unisciti a space esistente")}
              </span>
            </label>
          </div>

          {/* Join input */}
          {mode === "join" && (
            <div className="space-y-2">
              <label className="text-[11px] text-muted-foreground">
                {t("settings.sync.spaceIdLabel", "Space ID")}
              </label>
              <input
                type="text"
                value={spaceId}
                onChange={(e) => setSpaceId(e.target.value)}
                placeholder={t(
                  "settings.sync.spaceIdPlaceholder",
                  "Inserisci lo Space ID"
                )}
                className="w-full h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary"
              />
            </div>
          )}

          {/* Action button */}
          <button
            onClick={mode === "create" ? handleCreate : handleJoin}
            disabled={loading || (mode === "join" && !spaceId.trim())}
            className="h-8 px-4 text-xs rounded-md border border-border bg-foreground/5 text-foreground hover:bg-foreground/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading
              ? t("common.loading", "Caricamento...")
              : mode === "create"
              ? t("settings.sync.createButton", "Crea Space")
              : t("settings.sync.joinButton", "Unisciti")}
          </button>

          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status indicator */}
          <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-900">
            <Wifi className="h-4 w-4 text-green-600 dark:text-green-400" />
            <div className="flex-1">
              <p className="text-xs font-medium text-green-800 dark:text-green-200">
                {t("settings.sync.active", "Sync attivo")}
              </p>
              <p className="text-[11px] text-green-700 dark:text-green-300">
                {t("settings.sync.peerCount", "Peer connessi: {{count}}", {
                  count: status.peer_count,
                })}
              </p>
            </div>
          </div>

          {/* Space ID display */}
          <div className="space-y-2">
            <label className="text-[11px] text-muted-foreground">
              {t("settings.sync.yourSpaceId", "Il tuo Space ID")}
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 bg-muted rounded text-xs font-mono break-all">
                {status.space_id}
              </code>
              <button
                onClick={handleCopySpaceId}
                className="h-8 w-8 flex items-center justify-center rounded-md border border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
                aria-label={t("common.copy", "Copia")}
              >
                {copied ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground/60">
              {t(
                "settings.sync.shareSpaceId",
                "Condividi questo ID con altri dispositivi per unirsi allo stesso space."
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
