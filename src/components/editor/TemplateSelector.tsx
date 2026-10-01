import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText, BookOpen, Newspaper, ScrollText, Presentation,
  GraduationCap, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Template {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  content: string;
}

interface TemplateSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (content: string) => void;
}

export function TemplateSelector({ visible, onClose, onSelect }: TemplateSelectorProps) {
  const { t } = useTranslation();

  const TEMPLATES: Template[] = useMemo(() => [
    {
      id: "blank",
      label: t("templates.blank"),
      description: t("templates.blankDesc"),
      icon: FileText,
      content: "",
    },
    {
      id: "essay",
      label: t("templates.essay"),
      description: t("templates.essayDesc"),
      icon: BookOpen,
      content: `# Title\n\n## Introduction\n\nWrite your opening paragraph here. State your thesis and introduce the main points.\n\n## Body\n\n### First Point\n\nDevelop your first argument here.\n\n### Second Point\n\nDevelop your second argument here.\n\n### Third Point\n\nDevelop your third argument here.\n\n## Conclusion\n\nSummarize your main points and restate your thesis.\n`,
    },
    {
      id: "blog",
      label: t("templates.blog"),
      description: t("templates.blogDesc"),
      icon: Newspaper,
      content: `# Your Blog Post Title\n\n*A compelling subtitle that hooks the reader.*\n\n---\n\nWrite your introduction here — grab attention in the first two sentences.\n\n## The Problem\n\nDescribe what challenge your readers face.\n\n## The Solution\n\nExplain your approach step by step.\n\n## Key Takeaways\n\n- First takeaway\n- Second takeaway\n- Third takeaway\n\n## What's Next\n\nEnd with a call to action or a question for your readers.\n`,
    },
    {
      id: "story",
      label: t("templates.story"),
      description: t("templates.storyDesc"),
      icon: ScrollText,
      content: `# Story Title\n\n*by Author Name*\n\n---\n\n## Chapter 1\n\nThe story begins here. Set the scene, introduce the protagonist, and establish the world.\n\n---\n\n## Chapter 2\n\nRaise the stakes. Introduce conflict or a turning point.\n\n---\n\n## Chapter 3\n\nBring the story to its climax and resolution.\n`,
    },
    {
      id: "meeting",
      label: t("templates.meeting"),
      description: t("templates.meetingDesc"),
      icon: Presentation,
      content: `# Meeting Notes — ${new Date().toLocaleDateString()}\n\n**Attendees:** \n\n**Agenda:**\n\n## Discussion Points\n\n### Topic 1\n\n- \n\n### Topic 2\n\n- \n\n## Action Items\n\n- [ ] Action item 1 — *Owner*\n- [ ] Action item 2 — *Owner*\n- [ ] Action item 3 — *Owner*\n\n## Next Meeting\n\n- Date: \n- Topics: \n`,
    },
    {
      id: "research",
      label: t("templates.research"),
      description: t("templates.researchDesc"),
      icon: GraduationCap,
      content: `# Research: Topic\n\n## Research Question\n\nWhat are you trying to find out?\n\n## Sources\n\n1. Source 1 — [link]()\n2. Source 2 — [link]()\n3. Source 3 — [link]()\n\n## Key Findings\n\n### Finding 1\n\n\n\n### Finding 2\n\n\n\n## Analysis\n\nWhat patterns emerge? What conclusions can you draw?\n\n## Open Questions\n\n- \n- \n`,
    },
  ], [t]);

  const handleSelect = (template: Template) => {
    onSelect(template.content);
    onClose();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[110] flex items-center justify-center"
        >
          {/* Backdrop */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-md bg-background rounded-xl border border-border shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h2 className="text-sm font-medium text-foreground">{t("templates.title")}</h2>
              <button
                onClick={onClose}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
                aria-label={t("common.close")}
              >
                <X size={16} />
              </button>
            </div>

            {/* Templates grid */}
            <div className="p-4 grid grid-cols-2 gap-2">
              {TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  onClick={() => handleSelect(template)}
                  className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-foreground/5 hover:border-primary/30 transition-colors text-left group"
                >
                  <template.icon
                    size={18}
                    className="shrink-0 mt-0.5 text-muted-foreground group-hover:text-primary transition-colors"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">
                      {template.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                      {template.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
