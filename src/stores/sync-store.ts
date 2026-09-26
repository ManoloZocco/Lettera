import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useAppStore } from "@/stores/app-store";
import {
  activateVaultSync,
  deactivateVaultSync,
  isVaultSyncActive,
  onRemoteDelete,
  onRemoteUpdate,
} from "@/lib/vault-sync";

export interface SyncStatus {
  /** The shareable space ticket. Null when sync is off. */
  space_id: string | null;
  peer_count: number;
  running: boolean;
}

export interface SyncDocumentMeta {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
}

/** Where the ticket is remembered so sync can resume after a restart. */
const TICKET_KEY = "lettera.sync.ticket";

/** How often the status is re-polled while sync is running. */
const POLL_INTERVAL_MS = 5000;

function loadSavedTicket(): string | null {
  try {
    return localStorage.getItem(TICKET_KEY);
  } catch {
    return null;
  }
}

function saveTicket(ticket: string | null) {
  try {
    if (ticket) {
      localStorage.setItem(TICKET_KEY, ticket);
    } else {
      localStorage.removeItem(TICKET_KEY);
    }
  } catch {
    // Storage unavailable (private mode, quota): sync still works for this
    // session, it just won't resume automatically next launch.
  }
}

const IDLE_STATUS: SyncStatus = {
  space_id: null,
  peer_count: 0,
  running: false,
};

interface SyncState {
  status: SyncStatus;
  loading: boolean;
  error: string | null;
  /** Set once the event listeners and polling are wired up. */
  initialized: boolean;
  /** Bumped whenever a peer changes a document, so views can refetch. */
  lastRemoteChange: number;

  startSpace: () => Promise<void>;
  joinSpace: (spaceId: string) => Promise<void>;
  stopSpace: () => Promise<void>;
  rotateKey: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  initSync: () => Promise<UnlistenFn>;
}

export const useSyncStore = create<SyncState>((set, get) => ({
  status: IDLE_STATUS,
  loading: false,
  error: null,
  initialized: false,
  lastRemoteChange: 0,

  startSpace: async () => {
    console.log("[Sync] startSpace called");
    set({ loading: true, error: null });
    try {
      const ticket = await invoke<string>("sync_start");
      console.log("[Sync] sync_start returned a ticket");
      saveTicket(ticket);
      set({
        status: { space_id: ticket, peer_count: 0, running: true },
        loading: false,
      });
    } catch (err) {
      console.error("[Sync] startSpace failed:", err);
      set({ error: String(err), loading: false });
    }
  },

  joinSpace: async (spaceId: string) => {
    console.log("[Sync] joinSpace called");
    set({ loading: true, error: null });
    try {
      // The backend returns a ticket that also lists this device, so it can
      // bootstrap the next one.
      const ticket = await invoke<string>("sync_join", { spaceId });
      console.log("[Sync] sync_join succeeded");
      saveTicket(ticket);
      set({
        status: { space_id: ticket, peer_count: 0, running: true },
        loading: false,
      });
    } catch (err) {
      console.error("[Sync] joinSpace failed:", err);
      set({ error: String(err), loading: false });
    }
  },

  stopSpace: async () => {
    console.log("[Sync] stopSpace called");
    set({ loading: true, error: null });
    try {
      await invoke("sync_stop");
      saveTicket(null);
      set({ status: IDLE_STATUS, loading: false });
    } catch (err) {
      console.error("[Sync] stopSpace failed:", err);
      set({ error: String(err), loading: false });
    }
  },

  rotateKey: async () => {
    console.log("[Sync] rotateKey called");
    set({ loading: true, error: null });
    try {
      // The space moves to a brand new key: every ticket shared so far stops
      // working, and the remaining devices must be re-added with the new one.
      const ticket = await invoke<string>("sync_rotate_key");
      saveTicket(ticket);
      set({
        status: { space_id: ticket, peer_count: 0, running: true },
        loading: false,
      });
    } catch (err) {
      console.error("[Sync] rotateKey failed:", err);
      set({ error: String(err), loading: false });
    }
  },

  refreshStatus: async () => {
    try {
      const status = await invoke<SyncStatus>("sync_status");
      set({ status });
    } catch (err) {
      console.error("[Sync] refreshStatus failed:", err);
    }
  },

  /**
   * Wire up backend events, resume a previously joined space, and start
   * polling. Returns a cleanup function.
   */
  initSync: async () => {
    if (get().initialized) {
      return () => {};
    }
    set({ initialized: true });

    const unlisteners: UnlistenFn[] = [];

    unlisteners.push(
      await listen<number>("sync://peers-changed", (event) => {
        set((state) => ({
          status: { ...state.status, peer_count: event.payload },
        }));
      })
    );

    // Sync is started and stopped from the settings window, so every window
    // learns about it through this event rather than from its own action.
    unlisteners.push(
      await listen<SyncStatus>("sync://state-changed", (event) => {
        set({ status: event.payload });
      })
    );

    unlisteners.push(
      await listen<SyncDocumentMeta>("sync://document-updated", (event) => {
        console.log("[Sync] Remote update for document", event.payload.id);
        set({ lastRemoteChange: Date.now() });
        void onRemoteUpdate(event.payload);
      })
    );

    unlisteners.push(
      await listen<string>("sync://document-deleted", (event) => {
        console.log("[Sync] Remote deletion of document", event.payload);
        set({ lastRemoteChange: Date.now() });
        void onRemoteDelete(event.payload);
      })
    );

    // Resume the saved space, if any. A ticket created by this device also
    // works here: the backend filters our own id out of the bootstrap list.
    const savedTicket = loadSavedTicket();
    if (savedTicket) {
      console.log("[Sync] Resuming saved space");
      // Reconcile the vault before rejoining, so edits made while the app
      // was closed are in the store when peers exchange state.
      await activateVaultSync();
      await get().joinSpace(savedTicket);
    } else {
      await get().refreshStatus();
    }

    // Mirror the vault while sync runs, whichever window started or stopped
    // it: the settings window has its own store, but its state changes reach
    // this one through the backend events.
    const unsubscribeRunning = useSyncStore.subscribe((state, prev) => {
      if (state.status.running === prev.status.running) return;
      if (state.status.running) void activateVaultSync();
      else deactivateVaultSync();
    });
    if (!get().status.running) deactivateVaultSync();
    else if (!isVaultSyncActive()) void activateVaultSync();
    // Picking or changing the vault while sync runs starts mirroring the new one.
    const unsubscribeVault = useAppStore.subscribe(
      (state) => state.settings.vaultFolder,
      () => {
        if (get().status.running) void activateVaultSync();
      },
    );

    const timer = setInterval(() => {
      if (get().status.running) {
        void get().refreshStatus();
      }
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(timer);
      unsubscribeRunning();
      unsubscribeVault();
      deactivateVaultSync();
      unlisteners.forEach((fn) => fn());
      set({ initialized: false });
    };
  },
}));
