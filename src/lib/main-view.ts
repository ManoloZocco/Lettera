/** What the main area of the window shows. */
export type MainView = "editor" | "start" | "none";

/**
 * The editor when there is a document, otherwise the start screen; nothing
 * while the last session is coming back, and nothing before the
 * configuration is loaded: until then there are no tabs even for whoever
 * starts on a blank sheet, and a start screen drawn in that moment would be
 * thrown away right after, taking with it, as a first view, the keys kept
 * for the editor (src/lib/early-keys.ts).
 */
export function mainView({
  showEditor,
  sessionRestoring,
  configLoaded,
}: {
  showEditor: boolean;
  sessionRestoring: boolean;
  configLoaded: boolean;
}): MainView {
  if (showEditor) return "editor";
  if (!configLoaded || sessionRestoring) return "none";
  return "start";
}
