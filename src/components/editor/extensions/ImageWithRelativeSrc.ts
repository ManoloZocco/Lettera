import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import React, { Suspense, lazy } from "react";

const LazyImageNodeView = lazy(() =>
  import("./ImageNodeView").then((m) => ({ default: m.ImageNodeView }))
);

function ImageNodeViewWrapper(props: NodeViewProps) {
  return React.createElement(
    Suspense,
    { fallback: null },
    React.createElement(LazyImageNodeView, props)
  );
}

/**
 * Extends the default TipTap Image node with attributes for:
 * - relativeSrc: relative file path for markdown serialization
 * - width: manual resize width as percentage (10-150)
 * - widthPreset: "wide" | "full" | null
 * - caption: caption text displayed below the image
 *
 * Uses a custom React NodeView for interactive selection, resize, menu, and crop.
 */
export const ImageWithRelativeSrc = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      relativeSrc: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-relative-src"),
        renderHTML: (attributes) => {
          if (!attributes.relativeSrc) return {};
          return { "data-relative-src": attributes.relativeSrc };
        },
      },
      width: {
        default: null,
        parseHTML: (element) => {
          const val = element.getAttribute("data-width");
          return val ? Number(val) : null;
        },
        renderHTML: (attributes) => {
          if (attributes.width == null) return {};
          return { "data-width": String(attributes.width) };
        },
      },
      widthPreset: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-width-preset"),
        renderHTML: (attributes) => {
          if (!attributes.widthPreset) return {};
          return { "data-width-preset": attributes.widthPreset };
        },
      },
      caption: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-caption"),
        renderHTML: (attributes) => {
          if (!attributes.caption) return {};
          return { "data-caption": attributes.caption };
        },
      },
      placeholder: {
        default: false,
        parseHTML: (element) => element.getAttribute("data-placeholder") === "true",
        renderHTML: (attributes) => {
          if (!attributes.placeholder) return {};
          return { "data-placeholder": "true" };
        },
      },
      phWidth: {
        default: null,
        parseHTML: (element) => {
          const val = element.getAttribute("data-ph-width");
          return val ? Number(val) : null;
        },
        renderHTML: (attributes) => {
          if (attributes.phWidth == null) return {};
          return { "data-ph-width": String(attributes.phWidth) };
        },
      },
      phHeight: {
        default: null,
        parseHTML: (element) => {
          const val = element.getAttribute("data-ph-height");
          return val ? Number(val) : null;
        },
        renderHTML: (attributes) => {
          if (attributes.phHeight == null) return {};
          return { "data-ph-height": String(attributes.phHeight) };
        },
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeViewWrapper);
  },
});
