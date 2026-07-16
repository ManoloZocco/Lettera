import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";

export interface SyncStatus {
  space_id: string | null;
  peer_count: number;
  running: boolean;
}

interface SyncState {
  status: SyncStatus;
  loading: boolean;
  error: string | null;
  
  // Actions
  startSpace: () => Promise<void>;
  joinSpace: (spaceId: string) => Promise<void>;
  refreshStatus: () => Promise<void>;
}

export const useSyncStore = create<SyncState>((set) => ({
  status: { space_id: null, peer_count: 0, running: false },
  loading: false,
  error: null,

  startSpace: async () => {
    console.log("[Sync] startSpace called");
    set({ loading: true, error: null });
    try {
      console.log("[Sync] Invoking sync_start...");
      const spaceId = await invoke<string>("sync_start");
      console.log("[Sync] sync_start returned:", spaceId);
      set({ 
        status: { space_id: spaceId, peer_count: 0, running: true },
        loading: false 
      });
      console.log("[Sync] State updated, sync active");
    } catch (err) {
      console.error("[Sync] startSpace failed:", err);
      set({ error: String(err), loading: false });
    }
  },

  joinSpace: async (spaceId: string) => {
    console.log("[Sync] joinSpace called with:", spaceId);
    set({ loading: true, error: null });
    try {
      console.log("[Sync] Invoking sync_join...");
      await invoke("sync_join", { spaceId });
      console.log("[Sync] sync_join succeeded");
      set({ 
        status: { space_id: spaceId, peer_count: 0, running: true },
        loading: false 
      });
      console.log("[Sync] State updated, sync active");
    } catch (err) {
      console.error("[Sync] joinSpace failed:", err);
      set({ error: String(err), loading: false });
    }
  },

  refreshStatus: async () => {
    console.log("[Sync] refreshStatus called");
    try {
      const status = await invoke<SyncStatus>("sync_status");
      console.log("[Sync] Status:", status);
      set({ status });
    } catch (err) {
      console.error("[Sync] refreshStatus failed:", err);
    }
  },
}));
