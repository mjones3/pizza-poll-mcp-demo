import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { ConnectionStatus } from "./types";

interface ConnectionStoreState extends ConnectionStatus {
  // Additional state
  reconnectAttempts: number;
  maxReconnectAttempts: number;
  reconnectDelay: number;

  // Actions
  setConnected: (connected: boolean) => void;
  setParticipantCount: (count: number) => void;
  setReconnecting: (reconnecting: boolean) => void;
  setOffline: (offline: boolean) => void;
  updateLastSync: () => void;
  incrementReconnectAttempts: () => void;
  resetReconnectAttempts: () => void;
  setReconnectDelay: (delay: number) => void;

  // Computed
  shouldReconnect: () => boolean;
  getNextReconnectDelay: () => number;
  getConnectionStatusText: () => string;
  isFullyOnline: () => boolean;
  getOfflineDuration: () => number;
}

export const useConnectionStore = create<ConnectionStoreState>()(
  devtools(
    (set, get) => ({
      // Initial state
      isConnected: false,
      participantCount: 0,
      lastSync: new Date(),
      isReconnecting: false,
      isOffline: !navigator.onLine,
      offlineSince: !navigator.onLine ? new Date() : undefined,
      reconnectAttempts: 0,
      maxReconnectAttempts: 5,
      reconnectDelay: 1000, // Start with 1 second

      // Actions
      setConnected: (connected: boolean) => {
        set((state) => ({
          isConnected: connected,
          isReconnecting: false,
          lastSync: connected ? new Date() : state.lastSync,
          reconnectAttempts: connected ? 0 : state.reconnectAttempts,
        }));
      },

      setParticipantCount: (count: number) => {
        set({
          participantCount: Math.max(0, count),
          lastSync: new Date(),
        });
      },

      setReconnecting: (reconnecting: boolean) => {
        set({ isReconnecting: reconnecting });
      },

      updateLastSync: () => {
        set({ lastSync: new Date() });
      },

      incrementReconnectAttempts: () => {
        set((state) => ({
          reconnectAttempts: state.reconnectAttempts + 1,
          // Exponential backoff: double the delay each time, max 30 seconds
          reconnectDelay: Math.min(state.reconnectDelay * 2, 30000),
        }));
      },

      resetReconnectAttempts: () => {
        set({
          reconnectAttempts: 0,
          reconnectDelay: 1000,
        });
      },

      setReconnectDelay: (delay: number) => {
        set({ reconnectDelay: Math.max(1000, delay) });
      },

      setOffline: (offline: boolean) => {
        set((state) => ({
          isOffline: offline,
          offlineSince: offline ? state.offlineSince || new Date() : undefined,
          isConnected: offline ? false : state.isConnected,
        }));
      },

      // Computed functions
      shouldReconnect: () => {
        const state = get();
        return (
          !state.isConnected &&
          !state.isReconnecting &&
          state.reconnectAttempts < state.maxReconnectAttempts
        );
      },

      getNextReconnectDelay: () => {
        const state = get();
        return state.reconnectDelay;
      },

      getConnectionStatusText: () => {
        const state = get();
        if (state.isOffline) {
          return "Offline - votes will be queued";
        } else if (state.isConnected) {
          return `Connected (${state.participantCount} participants)`;
        } else if (state.isReconnecting) {
          return `Reconnecting... (attempt ${state.reconnectAttempts + 1}/${
            state.maxReconnectAttempts
          })`;
        } else if (state.reconnectAttempts >= state.maxReconnectAttempts) {
          return "Connection failed - please refresh";
        } else {
          return "Disconnected";
        }
      },

      isFullyOnline: () => {
        const state = get();
        return !state.isOffline && state.isConnected;
      },

      getOfflineDuration: () => {
        const state = get();
        if (!state.isOffline || !state.offlineSince) {
          return 0;
        }
        return Date.now() - state.offlineSince.getTime();
      },
    }),
    {
      name: "connection-store",
    }
  )
);
