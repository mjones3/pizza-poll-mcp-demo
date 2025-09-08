import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import { VotingState, QueuedVote } from "./types";

interface VotingStoreState extends VotingState {
  // Actions
  setCurrentVote: (optionId: string | undefined) => void;
  setVoting: (isVoting: boolean) => void;
  addOptimisticVote: (optionId: string) => void;
  removeOptimisticVote: (optionId: string) => void;
  clearOptimisticVotes: () => void;
  addPendingVote: (optionId: string) => void;
  removePendingVote: (optionId: string) => void;
  clearPendingVotes: () => void;
  rollbackOptimisticVote: (optionId: string) => void;

  // Enhanced offline support actions
  queueOfflineVote: (pollId: string, optionId: string) => void;
  removeQueuedVote: (voteId: string) => void;
  clearQueuedVotes: () => void;
  addOfflineVote: (pollId: string, optionId: string) => string; // Returns vote ID
  removeOfflineVote: (voteId: string) => void;
  clearOfflineVotes: () => void;
  addConflictedVote: (vote: QueuedVote) => void;
  removeConflictedVote: (voteId: string) => void;
  clearConflictedVotes: () => void;
  retryQueuedVote: (voteId: string) => void;

  // Computed
  hasOptimisticVote: (optionId: string) => boolean;
  getOptimisticVoteCount: (optionId: string) => number;
  hasPendingVotes: () => boolean;
  hasQueuedVotes: () => boolean;
  hasOfflineVotes: () => boolean;
  hasConflictedVotes: () => boolean;
  getQueuedVoteCount: () => number;
  getOfflineVoteCount: () => number;
  getConflictedVoteCount: () => number;
  getVoteForOption: (optionId: string) => QueuedVote | undefined;
}

export const useVotingStore = create<VotingStoreState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        currentVote: undefined,
        isVoting: false,
        lastVoteTime: undefined,
        optimisticVotes: {},
        pendingVotes: [],
        queuedVotes: [],
        offlineVotes: {},
        conflictedVotes: [],

        // Actions
        setCurrentVote: (optionId: string | undefined) => {
          set({
            currentVote: optionId,
            lastVoteTime: optionId ? new Date() : undefined,
          });
        },

        setVoting: (isVoting: boolean) => {
          set({ isVoting });
        },

        addOptimisticVote: (optionId: string) => {
          set((state) => ({
            optimisticVotes: {
              ...state.optimisticVotes,
              [optionId]: (state.optimisticVotes[optionId] || 0) + 1,
            },
          }));
        },

        removeOptimisticVote: (optionId: string) => {
          set((state) => {
            const newOptimisticVotes = { ...state.optimisticVotes };
            if (newOptimisticVotes[optionId] > 1) {
              newOptimisticVotes[optionId] -= 1;
            } else {
              delete newOptimisticVotes[optionId];
            }
            return { optimisticVotes: newOptimisticVotes };
          });
        },

        clearOptimisticVotes: () => {
          set({ optimisticVotes: {} });
        },

        addPendingVote: (optionId: string) => {
          set((state) => ({
            pendingVotes: [...state.pendingVotes, optionId],
          }));
        },

        removePendingVote: (optionId: string) => {
          set((state) => ({
            pendingVotes: state.pendingVotes.filter((id) => id !== optionId),
          }));
        },

        clearPendingVotes: () => {
          set({ pendingVotes: [] });
        },

        rollbackOptimisticVote: (optionId: string) => {
          const state = get();
          if (state.optimisticVotes[optionId]) {
            get().removeOptimisticVote(optionId);
          }
        },

        // Computed functions
        hasOptimisticVote: (optionId: string) => {
          const state = get();
          return (state.optimisticVotes[optionId] || 0) > 0;
        },

        getOptimisticVoteCount: (optionId: string) => {
          const state = get();
          return state.optimisticVotes[optionId] || 0;
        },

        hasPendingVotes: () => {
          const state = get();
          return state.pendingVotes.length > 0;
        },

        // Enhanced offline support actions
        queueOfflineVote: (pollId: string, optionId: string) => {
          const voteId = `vote_${Date.now()}_${Math.random()
            .toString(36)
            .substr(2, 9)}`;
          const queuedVote: QueuedVote = {
            id: voteId,
            pollId,
            optionId,
            timestamp: new Date(),
            retryCount: 0,
          };

          set((state) => ({
            queuedVotes: [...state.queuedVotes, queuedVote],
          }));
        },

        removeQueuedVote: (voteId: string) => {
          set((state) => ({
            queuedVotes: state.queuedVotes.filter((vote) => vote.id !== voteId),
          }));
        },

        clearQueuedVotes: () => {
          set({ queuedVotes: [] });
        },

        addOfflineVote: (pollId: string, optionId: string) => {
          const voteId = `offline_${Date.now()}_${Math.random()
            .toString(36)
            .substr(2, 9)}`;
          const offlineVote: QueuedVote = {
            id: voteId,
            pollId,
            optionId,
            timestamp: new Date(),
            retryCount: 0,
          };

          set((state) => ({
            offlineVotes: {
              ...state.offlineVotes,
              [voteId]: offlineVote,
            },
          }));

          return voteId;
        },

        removeOfflineVote: (voteId: string) => {
          set((state) => {
            const newOfflineVotes = { ...state.offlineVotes };
            delete newOfflineVotes[voteId];
            return { offlineVotes: newOfflineVotes };
          });
        },

        clearOfflineVotes: () => {
          set({ offlineVotes: {} });
        },

        addConflictedVote: (vote: QueuedVote) => {
          set((state) => ({
            conflictedVotes: [...state.conflictedVotes, vote],
          }));
        },

        removeConflictedVote: (voteId: string) => {
          set((state) => ({
            conflictedVotes: state.conflictedVotes.filter(
              (vote) => vote.id !== voteId
            ),
          }));
        },

        clearConflictedVotes: () => {
          set({ conflictedVotes: [] });
        },

        retryQueuedVote: (voteId: string) => {
          set((state) => {
            const queuedVotes = state.queuedVotes.map((vote) =>
              vote.id === voteId
                ? {
                    ...vote,
                    retryCount: vote.retryCount + 1,
                    timestamp: new Date(),
                  }
                : vote
            );
            return { queuedVotes };
          });
        },

        // Enhanced computed functions
        hasQueuedVotes: () => {
          const state = get();
          return state.queuedVotes.length > 0;
        },

        hasOfflineVotes: () => {
          const state = get();
          return Object.keys(state.offlineVotes).length > 0;
        },

        hasConflictedVotes: () => {
          const state = get();
          return state.conflictedVotes.length > 0;
        },

        getQueuedVoteCount: () => {
          const state = get();
          return state.queuedVotes.length;
        },

        getOfflineVoteCount: () => {
          const state = get();
          return Object.keys(state.offlineVotes).length;
        },

        getConflictedVoteCount: () => {
          const state = get();
          return state.conflictedVotes.length;
        },

        getVoteForOption: (optionId: string) => {
          const state = get();
          // Check queued votes first
          const queuedVote = state.queuedVotes.find(
            (vote) => vote.optionId === optionId
          );
          if (queuedVote) return queuedVote;

          // Check offline votes
          const offlineVote = Object.values(state.offlineVotes).find(
            (vote) => vote.optionId === optionId
          );
          if (offlineVote) return offlineVote;

          // Check conflicted votes
          const conflictedVote = state.conflictedVotes.find(
            (vote) => vote.optionId === optionId
          );
          return conflictedVote;
        },
      }),
      {
        name: "voting-store",
        // Only persist certain fields including offline data
        partialize: (state) => ({
          currentVote: state.currentVote,
          lastVoteTime: state.lastVoteTime,
          pendingVotes: state.pendingVotes,
          queuedVotes: state.queuedVotes,
          offlineVotes: state.offlineVotes,
          conflictedVotes: state.conflictedVotes,
        }),
      }
    ),
    {
      name: "voting-store",
    }
  )
);
