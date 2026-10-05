/**
 * Keeping the settings of several windows in step without echoes.
 *
 * Every window broadcasts its settings when they change, and applies the ones
 * the others broadcast. Applying them changes its own settings, which must not
 * be broadcast back: a one-shot "suppress the next broadcast" flag only
 * covered the first update after a message, so a window that updated twice
 * (or had its listener registered twice, which hot reloads did) sent the
 * settings back, and the windows bounced them for ever, re-rendering the app
 * each time. Two rules close that for good: settings identical to the ones in
 * force are ignored, and settings that only repeat what was received are not
 * sent.
 */

/** JSON with the keys sorted at every depth, so equal settings compare equal. */
export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
      : v,
  );
}

export function createSettingsSync() {
  let lastReceived: string | null = null;
  return {
    /**
     * Settings broadcast by another window: whether they change anything
     * here. They are remembered, so that applying them is not sent back.
     */
    receive(incoming: object, current: object): boolean {
      const json = stableJson(incoming);
      lastReceived = json;
      return json !== stableJson(current);
    },
    /** Whether settings that changed here must be sent: not a mere echo. */
    shouldBroadcast(settings: object): boolean {
      return stableJson(settings) !== lastReceived;
    },
  };
}
