import type { ChainedCommands, Editor } from "@tiptap/core";

/** The editor command behind each format menu/keybinding action id, shared by the native menu and the editor. */
const FORMAT_COMMANDS: Record<string, (chain: ChainedCommands) => ChainedCommands> = {
  "format.bold": (c) => c.toggleBold(),
  "format.italic": (c) => c.toggleItalic(),
  "format.underline": (c) => c.toggleUnderline(),
  "format.strikethrough": (c) => c.toggleStrike(),
  "format.code": (c) => c.toggleCode(),
  "format.highlight": (c) => c.toggleHighlight(),
  "format.paragraph": (c) => c.setParagraph(),
  "format.h1": (c) => c.toggleHeading({ level: 1 }),
  "format.h2": (c) => c.toggleHeading({ level: 2 }),
  "format.h3": (c) => c.toggleHeading({ level: 3 }),
  "format.bulletList": (c) => c.toggleBulletList(),
  "format.orderedList": (c) => c.toggleOrderedList(),
  "format.blockquote": (c) => c.toggleBlockquote(),
  "format.codeBlock": (c) => c.toggleCodeBlock(),
  "format.alignLeft": (c) => c.setTextAlign("left"),
  "format.alignCenter": (c) => c.setTextAlign("center"),
  "format.alignRight": (c) => c.setTextAlign("right"),
  "format.alignJustify": (c) => c.setTextAlign("justify"),
};

/** Runs a format action on `editor`. False when `id` is not one. */
export function runFormatAction(editor: Editor, id: string): boolean {
  const command = FORMAT_COMMANDS[id];
  if (!command) return false;
  command(editor.chain().focus()).run();
  return true;
}
