import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import type { Editor } from "@tiptap/core";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LayoutGrid, List, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useAppStore } from "@/stores/app-store";
import { writeFile } from "@/lib/tauri";
import { parseCardDocument, serializeCardDocument } from "./useCardDocument";
import { CardSlide } from "./CardSlide";
import type {
  SlideData,
  SlideOverrides,
  CardSettings,
  CardDocument,
} from "./types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SAVE_DEBOUNCE_MS = 2000;

// ---------------------------------------------------------------------------
// SortableItem wrapper
// ---------------------------------------------------------------------------

interface SortableItemProps {
  id: string;
  children: React.ReactNode;
}

function SortableItem({ id, children }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: "relative" as const,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CardModeViewProps {
  content: string;
  filePath: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CardModeView({ content, filePath }: CardModeViewProps) {
  const { t } = useTranslation();

  // ── Zustand selectors ──────────────────────────────────
  const activeCardSettings = useAppStore((s) => s.activeCardSettings);
  const setActiveCardSettings = useAppStore((s) => s.setActiveCardSettings);
  const setEditor = useAppStore((s) => s.setEditor);

  // ── Local state ────────────────────────────────────────
  const [slides, setSlides] = useState<SlideData[]>([]);
  const [viewMode, setViewMode] = useState<"editing" | "panorama">("editing");
  const [focusedSlideId, setFocusedSlideId] = useState<string | null>(null);

  // Structural undo history (snapshots of slides array)
  const [_structuralHistory, setStructuralHistory] = useState<SlideData[][]>([]);

  // Refs for latest values (used in save without stale closures)
  const slidesRef = useRef<SlideData[]>(slides);
  const settingsRef = useRef<CardSettings | null>(activeCardSettings);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  // Keep refs in sync
  useEffect(() => {
    slidesRef.current = slides;
  }, [slides]);
  useEffect(() => {
    settingsRef.current = activeCardSettings;
  }, [activeCardSettings]);

  // ── Initialization ─────────────────────────────────────

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const parsed = parseCardDocument(content);
    setSlides(parsed.slides);
    useAppStore.getState().setActiveCardSettings(parsed.settings);
  }, [content]);

  // ── Cleanup on unmount ─────────────────────────────────

  useEffect(() => {
    return () => {
      setActiveCardSettings(null);
      setEditor(null);
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [setActiveCardSettings, setEditor]);

  // ── DnD sensors ────────────────────────────────────────

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );

  // ── Save logic ─────────────────────────────────────────

  const performSave = useCallback(async () => {
    const currentSettings = settingsRef.current;
    const currentSlides = slidesRef.current;
    if (!currentSettings) return;

    const doc: CardDocument = {
      settings: currentSettings,
      slides: currentSlides,
    };

    const raw = serializeCardDocument(doc);

    try {
      useAppStore.getState().setSaveState("saving");
      await writeFile(filePath, raw);

      // Update tab content in store to keep in sync
      const store = useAppStore.getState();
      const tab = store.tabs.find((t) => t.path === filePath);
      if (tab) {
        // Update the tab's content and mark as saved
        useAppStore.setState((s) => ({
          tabs: s.tabs.map((t) =>
            t.id === tab.id ? { ...t, content: raw, isUnsaved: false } : t,
          ),
          isUnsaved: s.activeTabId === tab.id ? false : s.isUnsaved,
          fileContent: s.activeTabId === tab.id ? raw : s.fileContent,
        }));
      }

      useAppStore.getState().setSaveState("saved");
      setTimeout(() => {
        useAppStore.getState().setSaveState("idle");
      }, 2000);
    } catch (err) {
      console.error("Card mode save failed:", err);
      useAppStore.getState().setSaveState("idle");
    }
  }, [filePath]);

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    // Mark as unsaved immediately
    const store = useAppStore.getState();
    const tab = store.tabs.find((t) => t.path === filePath);
    if (tab) {
      useAppStore.setState((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tab.id ? { ...t, isUnsaved: true } : t,
        ),
        isUnsaved: s.activeTabId === tab.id ? true : s.isUnsaved,
      }));
    }

    saveTimerRef.current = setTimeout(performSave, SAVE_DEBOUNCE_MS);
  }, [performSave, filePath]);

  const manualSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    performSave();
  }, [performSave]);

  // ── Trigger save when settings change from panel ───────

  useEffect(() => {
    if (!initializedRef.current || !activeCardSettings) return;
    scheduleSave();
  }, [activeCardSettings, scheduleSave]);

  // ── Slide content change ───────────────────────────────

  const handleContentChange = useCallback(
    (id: string, html: string) => {
      setSlides((prev) =>
        prev.map((s) => (s.id === id ? { ...s, content: html } : s)),
      );
      scheduleSave();
    },
    [scheduleSave],
  );

  // ── Slide overrides change ─────────────────────────────

  const handleOverridesChange = useCallback(
    (id: string, overrides: SlideOverrides) => {
      setSlides((prev) =>
        prev.map((s) => (s.id === id ? { ...s, overrides } : s)),
      );
      scheduleSave();
    },
    [scheduleSave],
  );

  // ── Focus / Blur ───────────────────────────────────────

  const handleFocus = useCallback(
    (slideId: string, editor: Editor) => {
      setFocusedSlideId(slideId);
      useAppStore.getState().setEditor(editor);
    },
    [],
  );

  const handleBlur = useCallback(() => {
    useAppStore.getState().setEditor(null);
  }, []);

  // ── Structural history snapshot ────────────────────────

  const pushHistory = useCallback(() => {
    setStructuralHistory((prev) => [...prev.slice(-19), slidesRef.current]);
  }, []);

  // ── Add card ───────────────────────────────────────────

  const addCard = useCallback(
    (afterIndex?: number) => {
      pushHistory();
      const newSlide: SlideData = {
        id: crypto.randomUUID(),
        content: "",
      };

      setSlides((prev) => {
        const idx = afterIndex !== undefined ? afterIndex + 1 : prev.length;
        const next = [...prev];
        next.splice(idx, 0, newSlide);
        return next;
      });
      scheduleSave();
    },
    [pushHistory, scheduleSave],
  );

  // ── Delete card ────────────────────────────────────────

  const deleteCard = useCallback(
    (id: string) => {
      const current = slidesRef.current;
      if (current.length <= 1) return; // Min 1 card

      const slide = current.find((s) => s.id === id);
      const hasContent = slide?.content && slide.content.trim().length > 0;

      if (hasContent) {
        const confirmed = window.confirm(
          t("cardMode.deleteConfirm", "Delete this card? Its content will be lost."),
        );
        if (!confirmed) return;
      }

      pushHistory();
      setSlides((prev) => prev.filter((s) => s.id !== id));
      scheduleSave();
    },
    [pushHistory, scheduleSave, t],
  );

  // ── Reorder (DnD) ─────────────────────────────────────

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      pushHistory();
      setSlides((prev) => {
        const oldIndex = prev.findIndex((s) => s.id === active.id);
        const newIndex = prev.findIndex((s) => s.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return prev;
        return arrayMove(prev, oldIndex, newIndex);
      });
      scheduleSave();
    },
    [pushHistory, scheduleSave],
  );

  // ── Keyboard reorder ──────────────────────────────────

  const moveCard = useCallback(
    (direction: "up" | "down") => {
      if (!focusedSlideId) return;
      const current = slidesRef.current;
      const idx = current.findIndex((s) => s.id === focusedSlideId);
      if (idx === -1) return;

      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= current.length) return;

      pushHistory();
      setSlides((prev) => arrayMove(prev, idx, targetIdx));
      scheduleSave();
    },
    [focusedSlideId, pushHistory, scheduleSave],
  );

  // ── Structural undo ───────────────────────────────────

  const structuralUndo = useCallback(() => {
    setStructuralHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      setSlides(last);
      scheduleSave();
      return prev.slice(0, -1);
    });
  }, [scheduleSave]);

  // ── Exit card mode ────────────────────────────────────

  const exitCardMode = useCallback(() => {
    // Serialize current state
    const currentSettings = settingsRef.current;
    const currentSlides = slidesRef.current;
    if (!currentSettings) return;

    const doc: CardDocument = {
      settings: currentSettings,
      slides: currentSlides,
    };
    const raw = serializeCardDocument(doc);

    // Update the tab: set content to raw markdown, disable card mode
    const store = useAppStore.getState();
    const tab = store.tabs.find((t) => t.path === filePath);
    if (tab) {
      useAppStore.setState((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tab.id
            ? { ...t, content: raw, isCardMode: false, isUnsaved: false }
            : t,
        ),
        fileContent: s.activeTabId === tab.id ? raw : s.fileContent,
      }));
    }

    // Clean up
    setActiveCardSettings(null);
    setEditor(null);
  }, [filePath, setActiveCardSettings, setEditor]);

  // ── Keyboard shortcuts ────────────────────────────────

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      // Cmd+S: manual save
      if (mod && e.key === "s") {
        e.preventDefault();
        manualSave();
        return;
      }

      // Cmd+Shift+Enter: add card
      if (mod && e.shiftKey && e.key === "Enter") {
        e.preventDefault();
        const focusIdx = focusedSlideId
          ? slides.findIndex((s) => s.id === focusedSlideId)
          : undefined;
        addCard(focusIdx !== undefined && focusIdx !== -1 ? focusIdx : undefined);
        return;
      }

      // Cmd+Shift+ArrowUp: move focused card up
      if (mod && e.shiftKey && e.key === "ArrowUp") {
        e.preventDefault();
        moveCard("up");
        return;
      }

      // Cmd+Shift+ArrowDown: move focused card down
      if (mod && e.shiftKey && e.key === "ArrowDown") {
        e.preventDefault();
        moveCard("down");
        return;
      }

      // Cmd+Option+Z / Cmd+Alt+Z: structural undo
      if (mod && e.altKey && e.key === "z") {
        e.preventDefault();
        structuralUndo();
        return;
      }
    },
    [manualSave, addCard, moveCard, structuralUndo, focusedSlideId, slides],
  );

  // ── Slide IDs for DnD ─────────────────────────────────

  const slideIds = useMemo(() => slides.map((s) => s.id), [slides]);

  // ── Guard: no settings yet ─────────────────────────────

  if (!activeCardSettings) {
    return null;
  }

  // ── Render ─────────────────────────────────────────────

  return (
    <div
      ref={containerRef}
      className="card-mode-view"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        outline: "none",
      }}
    >
      {/* Top bar */}
      <div
        className="card-mode-topbar"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 16px",
          borderBottom: "1px solid var(--border-primary, #e0e0e0)",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            onClick={() =>
              setViewMode((v) => (v === "editing" ? "panorama" : "editing"))
            }
            title={
              viewMode === "editing"
                ? t("cardMode.panoramaView", "Panorama view")
                : t("cardMode.editingView", "Editing view")
            }
            style={{
              background: "none",
              border: "1px solid var(--border-primary, #e0e0e0)",
              borderRadius: 6,
              padding: "4px 8px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
              color: "var(--text-primary, #1a1a1a)",
              fontSize: 12,
            }}
          >
            {viewMode === "editing" ? (
              <LayoutGrid size={14} />
            ) : (
              <List size={14} />
            )}
            {viewMode === "editing"
              ? t("cardMode.panorama", "Panorama")
              : t("cardMode.editing", "Editing")}
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontSize: 12,
              color: "var(--text-secondary, #666)",
            }}
          >
            {t("cardMode.slideCount", "{{count}} cards", {
              count: slides.length,
            })}
          </span>
          <button
            type="button"
            onClick={exitCardMode}
            title={t("cardMode.exit", "Exit Card Mode")}
            style={{
              background: "none",
              border: "1px solid var(--border-primary, #e0e0e0)",
              borderRadius: 6,
              padding: "4px 8px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
              color: "var(--text-primary, #1a1a1a)",
              fontSize: 12,
            }}
          >
            <X size={14} />
            {t("cardMode.exitLabel", "Exit Card Mode")}
          </button>
        </div>
      </div>

      {/* Content area */}
      {viewMode === "editing" ? (
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "24px 0",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={slideIds}
              strategy={verticalListSortingStrategy}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 24,
                  width: "100%",
                  maxWidth: 480,
                  padding: "0 16px",
                }}
              >
                {slides.map((slide, index) => (
                  <SortableItem key={slide.id} id={slide.id}>
                    <CardSlide
                      slide={slide}
                      settings={activeCardSettings}
                      index={index}
                      totalSlides={slides.length}
                      onContentChange={handleContentChange}
                      onFocus={handleFocus}
                      onBlur={handleBlur}
                      onOverridesChange={handleOverridesChange}
                      onDelete={deleteCard}
                    />
                  </SortableItem>
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Add Card button */}
          <button
            type="button"
            onClick={() => addCard()}
            style={{
              marginTop: 24,
              marginBottom: 48,
              padding: "10px 20px",
              border: "2px dashed var(--border-primary, #e0e0e0)",
              borderRadius: 8,
              background: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              color: "var(--text-secondary, #666)",
              fontSize: 13,
              fontWeight: 500,
              transition: "border-color 0.15s, color 0.15s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "var(--accent, #3b82f6)";
              e.currentTarget.style.color = "var(--accent, #3b82f6)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "var(--border-primary, #e0e0e0)";
              e.currentTarget.style.color = "var(--text-secondary, #666)";
            }}
          >
            <Plus size={16} />
            {t("cardMode.addCard", "Add Card")}
          </button>
        </div>
      ) : (
        /* Panorama placeholder — Task 11 will implement CardPanorama */
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--text-secondary, #666)",
            fontSize: 14,
          }}
        >
          {t("cardMode.panoramaPlaceholder", "Panorama view coming soon...")}
        </div>
      )}
    </div>
  );
}
