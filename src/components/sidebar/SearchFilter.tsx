import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";

interface SearchFilterProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchFilter({ value, onChange }: SearchFilterProps) {
  const { t } = useTranslation();
  return (
    <div className="px-2 pt-2 pb-1">
      <div className="relative">
        <Search
          size={14}
          className="absolute left-2 top-1/2 -translate-y-1/2 text-foreground-secondary/50"
        />
        <input
          type="text"
          placeholder={t("sidebar.filterPlaceholder")}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-7 pl-7 pr-2 text-xs rounded-md bg-foreground/5 border border-transparent focus:border-accent/30 focus:bg-foreground/[0.03] text-foreground placeholder:text-foreground-secondary/40 outline-none transition-colors"
        />
      </div>
    </div>
  );
}
