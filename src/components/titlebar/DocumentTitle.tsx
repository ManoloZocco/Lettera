import { AnimatePresence, motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";

export function DocumentTitle() {
  const documentTitle = useAppStore((s) => s.documentTitle);
  const isUnsaved = useAppStore((s) => s.isUnsaved);

  return (
    <div className="flex items-center gap-1.5 text-sm text-foreground-secondary">
      <span className="truncate max-w-[200px]">{documentTitle}</span>
      <AnimatePresence>
        {isUnsaved && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="w-2 h-2 rounded-full bg-foreground-secondary/50"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
