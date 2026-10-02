import { motion } from "framer-motion";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Search, RotateCcw, Download, Upload, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAppStore, type AppSettings } from "@/stores/app-store";
import { SettingsSearchContext, useMatchesSearch } from "./settings-search";

const SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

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

/**
 * Ties a control to the label and description of the row that holds it, so a
 * switch or a group is announced with its name instead of as a bare button.
 */
const SettingRowContext = createContext<{ labelId: string; descriptionId?: string } | null>(null);

export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Shown but not operable: the setting depends on something not set yet. */
  disabled?: boolean;
  /** Accessible name when the toggle is not inside a `SettingRow`. */
  label?: string;
}) {
  const row = useContext(SettingRowContext);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={label ? undefined : row?.labelId}
      aria-describedby={row?.descriptionId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      // The off track carries a border and a filled thumb so the state reads
      // without relying on the faint tint it used to have (WCAG 1.4.11).
      className={`relative w-10 h-6 shrink-0 rounded-full border-2 transition-colors ${
        checked ? "bg-primary border-primary" : "bg-transparent border-muted-foreground"
      } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
    >
      <motion.span
        animate={{ x: checked ? 19 : 3 }}
        transition={SPRING}
        className={`absolute top-[3px] left-0 block w-3.5 h-3.5 rounded-full shadow-sm ${
          checked ? "bg-primary-foreground" : "bg-muted-foreground"
        }`}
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
  const id = useId();
  if (!matches) return null;

  const labelId = `${id}-label`;
  const descriptionId = description ? `${id}-desc` : undefined;

  return (
    <SettingRowContext.Provider value={{ labelId, descriptionId }}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div id={labelId} className="text-sm text-foreground">
            {label}
          </div>
          {description && (
            <p id={descriptionId} className="mt-0.5 text-[11px] text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <div className="shrink-0">{children}</div>
      </div>
    </SettingRowContext.Provider>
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
        aria-hidden="true"
        className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("settings.search.placeholder", "Search settings…")}
        className="w-full h-7 pl-7 pr-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary placeholder:text-muted-foreground"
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
      const { pickSavePath, writeFile } = await import("@/lib/tauri");
      const path = await pickSavePath({
        defaultPath: "lettera-settings.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!path) return;
      await writeFile(path, json);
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
        className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 transition-colors"
      >
        <RotateCcw size={12} aria-hidden="true" />
        {t("settings.reset.action", "Reset to defaults")}
      </button>
      <div className="flex items-center gap-2">
        <button
          onClick={handleImport}
          className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
        >
          <Upload size={12} aria-hidden="true" />
          {t("settings.import.action", "Import settings")}
        </button>
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 h-7 px-2.5 text-[11px] rounded-md border border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
        >
          <Download size={12} aria-hidden="true" />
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
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  /** Accessible name when the control is not inside a `SettingRow`. */
  label?: string;
}) {
  const row = useContext(SettingRowContext);
  return (
    <div
      role="group"
      aria-label={label}
      aria-labelledby={label ? undefined : row?.labelId}
      className="flex bg-foreground/5 rounded-lg p-0.5"
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={`px-3 py-1 text-xs rounded-md transition-colors ${
            value === opt.value
              ? "bg-primary text-primary-foreground font-medium"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A number typed into a text-like field. The text is kept apart from the value
 * so the field can be emptied and retyped; a valid number is committed as it is
 * typed, and on leaving the field an empty or out-of-range text goes back to
 * the last good value instead of being left as it was.
 */
export function NumberField({
  value,
  onCommit,
  min,
  max,
  step,
  label,
  className,
}: {
  value: number;
  onCommit: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = parseInt(e.target.value, 10);
        if (!Number.isNaN(parsed)) onCommit(Math.min(max, Math.max(min, parsed)));
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
}

/** Small uppercase heading that opens a group of settings inside a tab. */
export function SettingsGroupTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
      {children}
    </h3>
  );
}

/**
 * A number nudged with − and +, the way the editor font size has always been
 * set. Every "size" setting uses it, so the same kind of value is adjusted
 * the same way wherever it lives.
 */
export function NumberStepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = "",
  decreaseLabel,
  increaseLabel,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        type="button"
        className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground disabled:opacity-40"
        aria-label={decreaseLabel}
      >
        <Minus size={14} aria-hidden="true" />
      </button>
      <span
        role="status"
        className="text-sm text-foreground tabular-nums w-12 text-center"
      >
        {value}
        {unit}
      </span>
      <button
        onClick={() => onChange(clamp(value + step))}
        disabled={value >= max}
        type="button"
        className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground disabled:opacity-40"
        aria-label={increaseLabel}
      >
        <Plus size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
