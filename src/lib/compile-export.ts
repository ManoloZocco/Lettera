import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  PageBreak,
} from "docx";
import type { CompileDocument } from "@/lib/compile";
import type { CompileConfig } from "@/lib/binder";

/**
 * Export compiled documents as DOCX using the docx library.
 * Simplified approach: converts the compiled text into docx paragraphs.
 */
export async function exportDocxFromHtml(
  docs: CompileDocument[],
  config: CompileConfig,
  title: string,
): Promise<Uint8Array> {
  const children: Paragraph[] = [];

  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i]!
    if (doc.missing) continue;

    // Page break between chapters (except first)
    if (i > 0 && config.separator === "pageBreak") {
      children.push(
        new Paragraph({
          children: [new TextRun({ break: 1 }), new TextRun({ children: [new PageBreak()] })],
        }),
      );
    } else if (i > 0 && config.separator === "horizontalRule") {
      children.push(new Paragraph({ text: "———" }));
      children.push(new Paragraph({ text: "" }));
    } else if (i > 0 && config.separator === "extraSpace") {
      children.push(new Paragraph({ text: "" }));
      children.push(new Paragraph({ text: "" }));
      children.push(new Paragraph({ text: "" }));
    }

    // Auto heading
    if (config.autoHeading) {
      const headingLevel =
        config.headingLevel === 1
          ? HeadingLevel.HEADING_1
          : config.headingLevel === 2
          ? HeadingLevel.HEADING_2
          : HeadingLevel.HEADING_3;

      children.push(
        new Paragraph({
          children: [new TextRun({ text: doc.title, bold: true })],
          heading: headingLevel,
        }),
      );
    }

    // Convert markdown lines to paragraphs (simple approach)
    const lines = doc.markdown.split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        children.push(new Paragraph({ text: "" }));
        continue;
      }

      // Simple markdown heading detection
      const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)/);
      if (headingMatch) {
        const level = headingMatch[1]!.length;
        const headingLevel =
          level === 1
            ? HeadingLevel.HEADING_1
            : level === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
        children.push(
          new Paragraph({
            children: [new TextRun({ text: headingMatch[2] })],
            heading: headingLevel,
          }),
        );
        continue;
      }

      // Regular paragraph
      children.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed })],
          alignment: AlignmentType.LEFT,
        }),
      );
    }
  }

  const docxDocument = new Document({
    title,
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBuffer(docxDocument);
}
