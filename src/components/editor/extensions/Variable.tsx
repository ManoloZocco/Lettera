import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import React, { useState, useEffect, useRef } from "react";
import { useAppStore } from "@/stores/app-store";

export function VariableNodeView({ node }: { node: any }) {
  const key = node.attrs.key || "";
  const variables = useAppStore((s) => s.projectManifest?.compileConfig?.variables || {});
  const value = variables[key] || "";
  const updateVariable = useAppStore((s) => s.updateVariable);

  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditing(true);
  };

  const handleBlur = () => {
    setIsEditing(false);
    if (inputValue !== value) {
      updateVariable(key, inputValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setIsEditing(false);
      if (inputValue !== value) {
        updateVariable(key, inputValue);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setInputValue(value);
      setIsEditing(false);
    }
  };

  const displayText = value || `{${key}}`;

  return (
    <NodeViewWrapper className="inline-block align-middle select-none mx-0.5">
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className="px-1.5 py-0.5 text-xs rounded border border-amber-500 bg-background text-foreground outline-hidden w-24 inline-block align-middle"
        />
      ) : (
        <span
          onDoubleClick={handleDoubleClick}
          title={`Variable: {${key}} (Double click to edit value)`}
          className={`cursor-pointer inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-semibold select-none border transition-colors ${
            value
              ? "bg-amber-50 text-amber-800 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40"
              : "bg-red-50 text-red-800 border-red-200/60 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/40"
          }`}
        >
          {displayText}
        </span>
      )}
    </NodeViewWrapper>
  );
}

export const Variable = Node.create({
  name: "variable",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      key: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-key"),
        renderHTML: (attributes) => ({
          "data-key": attributes.key,
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="variable"]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes({ "data-type": "variable" }, HTMLAttributes),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VariableNodeView);
  },
});
