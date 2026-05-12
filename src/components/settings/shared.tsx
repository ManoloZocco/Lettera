import { motion } from "framer-motion";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Search, RotateCcw, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAppStore, type AppSettings } from "@/stores/app-store";
import { getSettingsSections, type SettingsTabId } from "./SettingsTabs";

const SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

/* ── Search context ─────────────────────────────────────
 * Provided by the Settings dialog / window. Each `SettingRow` consults it
 * to hide itself when the user's query doesn't match its label/description.
 */
interface SettingsSearchCtx {
  /** Lower-cased query string. Empty string means "no filter". */
  query: string;
}

const SettingsSearchContext = createContext<SettingsSearchCtx>({ query: "" });

export function SettingsSearchProvider({
  query,
  children,
}: {
  query: string;
  children: ReactNode;
}) {
  return (
    <SettingsSearchContext.Provider value={{ query: query.trim().toLowerCase() }}>
      {children}
    </SettingsSearchContext.Provider>
  );
}

export function useSettingsSearch(): SettingsSearchCtx {
  return useContext(SettingsSearchContext);
}

/** Returns true if the combined haystack matches the current search query. */
export function useMatchesSearch(...parts: Array<string | undefined>): boolean {
  const { query } = useSettingsSearch();
  if (!query) return true;
  const haystack = parts.filter(Boolean).join(" ").toLowerCase();
  return haystack.includes(query);
}

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors ${
        checked ? "bg-primary" : "bg-foreground/15"
      }`}
    >
      <motion.div
        animate={{ x: checked ? 18 : 2 }}
        transition={SPRING}
        className="absolute top-0.5 w-4 h-4 rounded-full bg-background shadow-sm"
      />
    </button>
  );
}

export function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  const matches = useMatchesSearch(label, description);
  if (!matches) return null;

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-sm text-foreground">{label}</div>
        {description && (
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">{description}</p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/**
 * Wrapper for a block of content (header + free-form UI) that should hide
 * itself when the search query doesn't match any of the provided terms.
 */
export function SearchableBlock({
  terms,
  children,
}: {
  terms: Array<string | undefined>;
  children: ReactNode;
}) {
  const matches = useMatchesSearch(...terms);
  if (!matches) return null;
  return <>{children}</>;
}

/**
 * Compute which tabs have at least one match for the current query, using the
 * `searchKeys` metadata declared by each section in SettingsTabs.tsx.
 *
 * When `query` is empty, every tab is considered visible.
 */
export function useVisibleSettingsTabs(
  query: string,
): Set<SettingsTabId> {
  const { t } = useTranslation();
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const sections = getSettingsSections();
    if (!q) return new Set(sections.map((s) => s.id));
    const visible = new Set<SettingsTabId>();
    for (const section of sections) {
      const resolved = [t(section.labelKey), ...section.searchKeys.map((k) => t(k))]
        .join(" ")
        .toLowerCase();
      if (resolved.includes(q)) visible.add(section.id);
    }
    return visible;
  }, [query, t]);
}

export function SettingsSearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="relative">
      <Search
        size={12}
        className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("settings.search.placeholder", "Search settings…")}
        className="w-full h-7 pl-7 pr-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary placeholder:text-muted-foreground/50"
        aria-label={t("settings.search.placeholder", "Search settings…")}
      />
    </div>
  );
}

/**
 * Footer actions: Reset / Export / Import. Shared between the inline dialog
 * and the standalone Settings window.
 */
export function SettingsFooter() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const resetSettings = useAppStore((s) => s.resetSettings);
  const importSettings = useAppStore((s) => s.importSettings);

  const handleReset = async () => {
    const message = t(
      "settings.reset.confirm",
      "Reset all settings to defaults? Recent and pinned files will be kept.",
    );
    let ok = false;
    try {
      const { ask } = await import("@tauri-apps/plugin-dialog");
      ok = await ask(message, { title: "Lettera" });
    } catch {
      ok = window.confirm(message);
    }
    if (!ok) return;
    resetSettings();
    toast.success(t("settings.reset.success", "Settings reset to defaults"));
  };

  const handleExport = async () => {
    const json = JSON.stringify(settings, null, 2);
    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({
        defaultPath: "lettera-settings.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!path) return;
      const { writeFile } = await import("@/lib/tauri");
      await writeFile(path as string, json);
      toast.success(t("settings.export.success", "Settings exported"));
    } catch {
      // Web / non-Tauri fallback
      try {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "lettera-settings.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success(t("settings.export.success", "Settings exported"));
      } catch (err) {
        console.error("Export settings failed:", err);
        toast.error(t("settings.export.error", "Could not export settings"));
      }
    }
  };

  const applyImportedText = (text: string) => {
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("not an object");
      }
      // Minimal shape check: must look like a settings payload.
      const knownKeys: Array<keyof AppSettings> = [
        "themeMode",
        "fontFamily",
        "language",
        "fontSize",
      ];
      const hasKnownKey = knownKeys.some((k) => k in (parsed as Record<string, unknown>));
      if (!hasKnownKey) throw new Error("missing known keys");
      importSettings(parsed as Partial<AppSettings>);
      toast.success(t("settings.import.success", "Settings imported"));
    } catch (err) {
      console.error("Import settings failed:", err);
      toast.error(t("settings.import.error", "Invalid settings file"));
    }
  };

  const handleImport = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const picked = await open({
        multiple: false,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!picked) return;
      const { readFile } = await import("@/lib/tauri");
      const text = await readFile(picked as string);
      applyImportedText(text);
    } catch {
      // Web / non-Tauri fallback: hidden <input type=file>
      try {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "application/json,.json";
        input.addEventListener("change", () => {
          const file = input.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => applyImportedText(String(reader.result ?? ""));
          reader.onerror = () =>
            toast.error(t("settings.import.error", "Invalid settings file"));
          reader.readAsText(file);
        });
        input.click();
      } catch (err) {
        console.error("Import fallback failed:", err);
        toast.error(t("settings.import.error", "Invalid settings file"));
      }
    }
  };

  return (
    <div
      className="flex items-center justify-between gap-2 px-4 py-2 shrink-0"
      style={{
        borderTop: "1px solid var(--border)",
        backgroundColor: "rgba(0,0,0,0.02)",
      }}
    >
      <button
        onClick={handleReset}
        className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-red-500/20 text-red-600 hover:bg-red-500/10 transition-colors"
      >
        <RotateCcw size={12} />
        {t("settings.reset.action", "Reset to defaults")}
      </button>
      <div className="flex items-center gap-2">
        <button
          onClick={handleImport}
          className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
        >
          <Upload size={12} />
          {t("settings.import.action", "Import settings")}
        </button>
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
        >
          <Download size={12} />
          {t("settings.export.action", "Export settings")}
        </button>
      </div>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex bg-foreground/5 rounded-lg p-0.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1 text-xs rounded-md transition-colors ${
            value === opt.value
              ? "bg-accent text-accent-foreground font-medium"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
