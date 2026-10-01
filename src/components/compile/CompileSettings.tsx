import { useState } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import type { CompileConfig, CompileSeparator, CompilePageNumberPosition } from "@/lib/binder";

interface CompileSettingsProps {
  config: CompileConfig;
  onChange: (config: CompileConfig) => void;
}

function SettingGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">
        {label}
      </h4>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

/** The row is the label: wrapping the control names it without ids. */
function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-2 px-1">
      <span className="text-[11px] text-foreground">{label}</span>
      {children}
    </label>
  );
}

function SmallSelect<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="text-[11px] bg-transparent border rounded-md px-2 py-1 text-foreground outline-none"
      style={{ borderColor: "var(--control-border)" }}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function CompileSettings({ config, onChange }: CompileSettingsProps) {
  const { t } = useTranslation();
  const [newVarKey, setNewVarKey] = useState("");
  const [newVarValue, setNewVarValue] = useState("");

  const update = <K extends keyof CompileConfig>(key: K, value: CompileConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b shrink-0" style={{ borderColor: "var(--border)" }}>
        <h3 className="text-xs font-medium text-foreground uppercase tracking-wider">
          {t("compile.settings", "Impostazioni")}
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-auto-hide p-3">
        {/* Chapter Separation */}
        <SettingGroup label={t("compile.separation", "Separazione capitoli")}>
          <SettingRow label={t("compile.separator", "Separatore")}>
            <SmallSelect<CompileSeparator>
              value={config.separator}
              options={[
                { value: "pageBreak", label: t("compile.sep.pageBreak", "Salto pagina") },
                { value: "horizontalRule", label: t("compile.sep.hr", "Riga orizzontale") },
                { value: "extraSpace", label: t("compile.sep.space", "Spazio extra") },
              ]}
              onChange={(v) => update("separator", v)}
            />
          </SettingRow>

          <SettingRow label={t("compile.autoHeading", "Intestazione auto")}>
            <input
              type="checkbox"
              checked={config.autoHeading}
              onChange={(e) => update("autoHeading", e.target.checked)}
              className="accent-primary"
            />
          </SettingRow>

          {config.autoHeading && (
            <SettingRow label={t("compile.headingLevel", "Livello")}>
              <SmallSelect<string>
                value={String(config.headingLevel)}
                options={[
                  { value: "1", label: "H1" },
                  { value: "2", label: "H2" },
                  { value: "3", label: "H3" },
                ]}
                onChange={(v) => update("headingLevel", Number(v) as 1 | 2 | 3)}
              />
            </SettingRow>
          )}
        </SettingGroup>

        {/* Typography */}
        <SettingGroup label={t("compile.typography", "Tipografia")}>
          <SettingRow label={t("compile.font", "Font")}>
            <SmallSelect<string>
              value={config.fontFamily}
              options={[
                { value: "Literata", label: "Literata" },
                { value: "Inter", label: "Inter" },
                { value: "Georgia", label: "Georgia" },
                { value: "Times New Roman", label: "Times New Roman" },
              ]}
              onChange={(v) => update("fontFamily", v)}
            />
          </SettingRow>

          <SettingRow label={t("compile.fontSize", "Dimensione")}>
            <div className="flex items-center gap-1">
              <input
                type="range"
                min={10}
                max={14}
                step={1}
                value={config.fontSizePt}
                onChange={(e) => update("fontSizePt", Number(e.target.value))}
                aria-valuetext={`${config.fontSizePt}pt`}
                className="w-16 accent-primary"
              />
              <span className="text-[11px] text-muted-foreground tabular-nums w-6 text-right">
                {config.fontSizePt}pt
              </span>
            </div>
          </SettingRow>

          <SettingRow label={t("compile.lineSpacing", "Interlinea")}>
            <SmallSelect<string>
              value={config.lineSpacing}
              options={[
                { value: "single", label: t("compile.ls.single", "Singola") },
                { value: "onePointFive", label: "1.5" },
                { value: "double", label: t("compile.ls.double", "Doppia") },
              ]}
              onChange={(v) => update("lineSpacing", v as CompileConfig["lineSpacing"])}
            />
          </SettingRow>
        </SettingGroup>

        {/* Page Layout */}
        <SettingGroup label={t("compile.layout", "Layout pagina")}>
          <SettingRow label={t("compile.margins", "Margini")}>
            <SmallSelect<string>
              value={config.margins}
              options={[
                { value: "narrow", label: t("compile.margins.narrow", "Stretti") },
                { value: "normal", label: t("compile.margins.normal", "Normali") },
                { value: "wide", label: t("compile.margins.wide", "Larghi") },
              ]}
              onChange={(v) => update("margins", v as CompileConfig["margins"])}
            />
          </SettingRow>

          <SettingRow label={t("compile.pageNumbers", "Numeri di pagina")}>
            <input
              type="checkbox"
              checked={config.pageNumbers}
              onChange={(e) => update("pageNumbers", e.target.checked)}
              className="accent-primary"
            />
          </SettingRow>

          {config.pageNumbers && (
            <SettingRow label={t("compile.pageNumberPos", "Posizione")}>
              <SmallSelect<CompilePageNumberPosition>
                value={config.pageNumberPosition}
                options={[
                  { value: "bottomCenter", label: t("compile.pn.center", "Basso centro") },
                  { value: "bottomRight", label: t("compile.pn.right", "Basso destra") },
                ]}
                onChange={(v) => update("pageNumberPosition", v)}
              />
            </SettingRow>
          )}
        </SettingGroup>

        {/* Binder Variables */}
        <SettingGroup label={t("compile.variables", "Variabili del Binder")}>
          <div className="space-y-1.5 mt-1">
            {Object.entries(config.variables || {}).map(([key, val]) => (
              <div key={key} className="flex items-center gap-1.5 px-1 py-0.5 rounded-md hover:bg-foreground/5 group">
                <span className="text-[11px] font-mono bg-muted text-muted-foreground px-1.5 py-0.5 rounded max-w-[90px] truncate select-all" title={key}>
                  {key}
                </span>
                <input
                  type="text"
                  value={val}
                  onChange={(e) => {
                    const updated = { ...(config.variables || {}) };
                    updated[key] = e.target.value;
                    update("variables", updated);
                  }}
                  aria-label={key}
                  className="text-[11px] bg-transparent border-b border-transparent hover:border-control focus:border-primary flex-1 px-1 py-0.5 outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...(config.variables || {}) };
                    delete updated[key];
                    update("variables", updated);
                  }}
                  className="flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity rounded shrink-0"
                  aria-label={`${t("common.delete", "Elimina")}: ${key}`}
                >
                  <X aria-hidden="true" size={12} />
                </button>
              </div>
            ))}

            <div className="flex gap-1 items-center mt-3 pt-2 border-t border-dashed" style={{ borderColor: "var(--border)" }}>
              <input
                type="text"
                aria-label={t("compile.varKeyPlaceholder", "Nome...")}
                placeholder={t("compile.varKeyPlaceholder", "Nome...")}
                value={newVarKey}
                onChange={(e) => setNewVarKey(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
                className="text-[11px] px-1.5 py-1 bg-transparent border rounded-md outline-none w-[75px] shrink-0"
                style={{ borderColor: "var(--control-border)" }}
              />
              <input
                type="text"
                aria-label={t("compile.varValuePlaceholder", "Valore...")}
                placeholder={t("compile.varValuePlaceholder", "Valore...")}
                value={newVarValue}
                onChange={(e) => setNewVarValue(e.target.value)}
                className="text-[11px] px-1.5 py-1 bg-transparent border rounded-md outline-none flex-1 min-w-0"
                style={{ borderColor: "var(--control-border)" }}
              />
              <button
                type="button"
                aria-label={t("compile.addVariable", "Aggiungi variabile")}
                onClick={() => {
                  if (!newVarKey) return;
                  const updated = { ...(config.variables || {}) };
                  updated[newVarKey] = newVarValue;
                  update("variables", updated);
                  setNewVarKey("");
                  setNewVarValue("");
                }}
                disabled={!newVarKey}
                className="flex h-6 w-6 items-center justify-center bg-primary text-primary-foreground text-[11px] font-medium rounded-md hover:bg-primary/95 disabled:opacity-50 transition-colors shrink-0"
              >
                +
              </button>
            </div>
          </div>
        </SettingGroup>
      </div>
    </div>
  );
}
