import { Node, mergeAttributes } from "@tiptap/core";
import { useAppStore } from "@/stores/app-store";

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
    return ({ node, editor }) => {
      const key = node.attrs.key || "";

      // Create container
      const container = document.createElement("span");
      container.className = "inline-block align-middle select-none mx-0.5";

      // Create content wrapper
      const contentSpan = document.createElement("span");
      container.appendChild(contentSpan);

      let isEditing = false;
      let unsubscribeStore: (() => void) | null = null;

      const updateUI = (currentVal: string) => {
        if (isEditing) return;
        contentSpan.innerHTML = "";
        
        const displayText = currentVal || `{${key}}`;
        const span = document.createElement("span");
        span.className = `cursor-pointer inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-semibold select-none border transition-colors ${
          currentVal
            ? "bg-warning/10 text-warning border-warning/30"
            : "bg-destructive/10 text-destructive border-destructive/30"
        }`;
        span.textContent = displayText;
        span.title = `Variable: {${key}} (Double click to edit value)`;
        
        // Double click handler to enter edit mode
        span.addEventListener("dblclick", (e) => {
          e.stopPropagation();
          if (!editor.isEditable) return;
          enterEditMode(currentVal);
        });

        contentSpan.appendChild(span);
      };

      const enterEditMode = (currentVal: string) => {
        isEditing = true;
        contentSpan.innerHTML = "";

        const input = document.createElement("input");
        input.type = "text";
        input.value = currentVal;
        input.className = "px-1.5 py-0.5 text-xs rounded-sm border border-warning bg-background text-foreground outline-hidden w-24 inline-block align-middle";

        const saveChanges = () => {
          const newVal = input.value;
          isEditing = false;
          if (newVal !== currentVal) {
            useAppStore.getState().updateVariable(key, newVal);
          } else {
            updateUI(currentVal);
          }
        };

        const discardChanges = () => {
          isEditing = false;
          updateUI(currentVal);
        };

        input.addEventListener("blur", saveChanges);
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            input.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            discardChanges();
          }
        });

        contentSpan.appendChild(input);
        
        // Focus and select
        requestAnimationFrame(() => {
          input.focus();
          input.select();
        });
      };

      // Subscribe to Zustand store changes
      const val = useAppStore.getState().projectManifest?.compileConfig?.variables?.[key] || "";
      updateUI(val);

      unsubscribeStore = useAppStore.subscribe(
        (state) => state.projectManifest?.compileConfig?.variables?.[key] || "",
        (newVal) => {
          updateUI(newVal);
        }
      );

      return {
        dom: container,
        destroy() {
          if (unsubscribeStore) {
            unsubscribeStore();
          }
        },
      };
    };
  },
});
