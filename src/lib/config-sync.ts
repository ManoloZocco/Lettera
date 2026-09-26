/**
 * Configuration arriving from another device.
 *
 * The counterpart of the `pushConfig` in `useAppConfiguration`: that one sends
 * a configuration file out when it changes here, this one takes one in.
 */

import { useAppStore } from "@/stores/app-store";
import { atomicWriteFile, createDirectory, getConfigDir, registerTrustedScope } from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";
import {
  configDirFor,
  effectiveConfigLocation,
  stripMachineLocalSettings,
  type ConfigFile,
  type ConfigLocation,
} from "@/lib/config-location";
import type { KeybindingsMap } from "@/lib/keybindings";
import type { SnippetsList } from "@/lib/snippets";
import { applyRetention, mergeWritingStats, type WritingStats } from "@/lib/writing-stats";

/**
 * Apply an incoming configuration file, when it belongs to the sede this
 * device is actually using.
 *
 * A device that keeps its configuration in the app folder has no business
 * being reconfigured by a vault's settings, and the other way round: the
 * switch is what the user chose here, and it is not up for renegotiation by
 * whoever saves first.
 *
 * Returns true when the file was applied.
 */
export async function applyIncomingConfig(
  file: ConfigFile,
  location: ConfigLocation,
  content: string,
): Promise<boolean> {
  const store = useAppStore.getState();
  const { configLocation, vaultFolder } = store.settings;
  if (effectiveConfigLocation(configLocation, vaultFolder) !== location) return false;

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    console.warn(`[Sync] Ignoring a ${file} that is not valid JSON`);
    return false;
  }

  switch (file) {
    case "settings.json":
      store.loadSettings(stripMachineLocalSettings(parsed as Record<string, unknown>));
      break;
    case "keybindings.json":
      store.setKeybindings(parsed as KeybindingsMap);
      break;
    case "snippets.json":
      store.setSnippets(parsed as SnippetsList);
      break;
    case "writing-stats.json":
      // Statistics are additive: two devices both wrote words today, and the
      // honest total is the sum, not whichever file arrived last.
      store.setWritingStats(
        applyRetention(mergeWritingStats(store.writingStats, parsed as WritingStats)),
      );
      break;
  }

  // Write it through as well, so a restart before the next auto-save still
  // finds the version that arrived.
  try {
    const appDir = await getConfigDir();
    const dir = configDirFor(configLocation, appDir, vaultFolder);
    await createDirectory(dir);
    await registerTrustedScope(dir);
    await atomicWriteFile(joinPath(dir, file), content);
  } catch (err) {
    console.warn(`[Sync] Could not write the incoming ${file}:`, err);
  }

  return true;
}
