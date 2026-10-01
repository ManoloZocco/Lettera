import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSyncStore } from "@/stores/sync-store";
import { useAppStore } from "@/stores/app-store";
import { Copy, Check, Wifi, AlertTriangle, KeyRound } from "lucide-react";
import { toast } from "sonner";

export function SyncBlock() {
  const { t } = useTranslation();
  const {
    status,
    loading,
    error,
    startSpace,
    joinSpace,
    stopSpace,
    rotateKey,
    refreshStatus,
  } = useSyncStore();
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);
  const [mode, setMode] = useState<"create" | "join">("create");
  const [spaceId, setSpaceId] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  // The settings window has its own store instance, so pull the current state.
  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleCreate = async () => {
    await startSpace();
  };

  const handleJoin = async () => {
    if (!spaceId.trim()) return;
    await joinSpace(spaceId.trim());
  };

  const handleStop = async () => {
    await stopSpace();
    setSpaceId("");
    setConfirmRotate(false);
  };

  // Rotating cuts off every other device until it is re-added, so it takes a
  // second click to confirm.
  const handleRotate = async () => {
    if (!confirmRotate) {
      setConfirmRotate(true);
      return;
    }
    setConfirmRotate(false);
    await rotateKey();
    toast.success(t("settings.sync.rotated"));
  };

  const handleCopySpaceId = async () => {
    if (status.space_id) {
      await navigator.clipboard.writeText(status.space_id);
      setCopied(true);
      toast.success(t("settings.sync.copied"));
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.sync.title")}
        </h3>
        <p className="text-[11px] text-muted-foreground">
          {t("settings.sync.description")}
        </p>
        {!vaultFolder && (
          <p className="flex items-start gap-1.5 text-[11px] text-foreground">
            <AlertTriangle aria-hidden="true" size={12} className="mt-0.5 shrink-0 text-destructive" />
            {t("settings.sync.noVault")}
          </p>
        )}
      </div>

      {!status.running ? (
        <div className="space-y-4">
          {/* Mode selector */}
          <fieldset className="space-y-2">
            <legend className="sr-only">{t("settings.sync.title")}</legend>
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
                {t("settings.sync.createSpace")}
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
                {t("settings.sync.joinSpace")}
              </span>
            </label>
          </fieldset>

          {/* Join input */}
          {mode === "join" && (
            <div className="space-y-2">
              <label htmlFor="sync-space-id" className="block text-[11px] text-muted-foreground">
                {t("settings.sync.spaceIdLabel")}
              </label>
              <input
                id="sync-space-id"
                type="text"
                value={spaceId}
                onChange={(e) => setSpaceId(e.target.value)}
                placeholder={t("settings.sync.spaceIdPlaceholder")}
                className="w-full h-8 px-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary"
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
              ? t("common.loading")
              : mode === "create"
              ? t("settings.sync.createButton")
              : t("settings.sync.joinButton")}
          </button>

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status indicator */}
          <div className="flex items-center gap-2 p-3 rounded-lg border border-border bg-foreground/5">
            <Wifi aria-hidden="true" className="h-4 w-4 text-primary" />
            <div className="flex-1">
              <p className="text-xs font-medium text-foreground">
                {t("settings.sync.active")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {t("settings.sync.peerCount", { peers: status.peer_count })}
              </p>
            </div>
          </div>

          {/* Space ID display */}
          <div className="space-y-2">
            <span id="sync-your-space-id" className="block text-[11px] text-muted-foreground">
              {t("settings.sync.yourSpaceId")}
            </span>
            <div className="flex items-center gap-2">
              <code
                aria-labelledby="sync-your-space-id"
                className="flex-1 px-3 py-2 bg-foreground/5 text-foreground rounded text-xs font-mono break-all max-h-24 overflow-y-auto"
              >
                {status.space_id}
              </code>
              <button
                onClick={handleCopySpaceId}
                className="h-8 w-8 shrink-0 flex items-center justify-center rounded-md border border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
                aria-label={t("common.copy")}
              >
                {copied ? <Check aria-hidden="true" className="h-3 w-3" /> : <Copy aria-hidden="true" className="h-3 w-3" />}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {t("settings.sync.shareSpaceId")}
            </p>
          </div>

          {/* The ticket grants full read/write access — say so plainly. */}
          <div className="flex items-start gap-2 p-3 rounded-lg border border-destructive/50 bg-foreground/5">
            <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5 text-destructive" />
            <p className="text-[11px] text-foreground">
              {t("settings.sync.securityWarning")}
            </p>
          </div>

          {/* Key rotation: the only way to revoke a leaked Space ID. */}
          <div className="space-y-2">
            <button
              onClick={handleRotate}
              disabled={loading}
              className="h-8 px-4 text-xs rounded-md border border-border bg-foreground/5 text-foreground hover:bg-foreground/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
            >
              <KeyRound aria-hidden="true" className="h-3 w-3" />
              {loading
                ? t("common.loading")
                : confirmRotate
                ? t("settings.sync.rotateConfirm")
                : t("settings.sync.rotateButton")}
            </button>
            <p className="text-[11px] text-muted-foreground">
              {t("settings.sync.rotateDescription")}
            </p>
          </div>

          <button
            onClick={handleStop}
            disabled={loading}
            className="h-8 px-4 text-xs rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? t("common.loading") : t("settings.sync.stopButton")}
          </button>

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
