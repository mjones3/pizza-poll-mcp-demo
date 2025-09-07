import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { Poll, PollOption } from "./types";

interface PollState {
  // State
  currentPoll: Poll | null;
  polls: Record<string, Poll>;
  isLoading: boolean;
  error: string | null;

  // Actions
  setPoll: (poll: Poll) => void;
  updatePollOptions: (pollId: string, options: PollOption[]) => void;
  updateVoteCount: (pollId: string, optionId: string, newCount: number) => void;
  incrementVoteCount: (pollId: string, optionId: string) => void;
  decrementVoteCount: (pollId: string, optionId: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearPoll: () => void;

  // Computed
  getTotalVotes: (pollId: string) => number;
  getOptionPercentage: (pollId: string, optionId: string) => number;

  // Getters (for hook compatibility)
  poll: Poll | null;
  loading: boolean;
}

export const usePollStore = create<PollState>()(
  devtools(
    (set, get) => ({
      // Initial state
      currentPoll: null,
      polls: {},
      isLoading: false,
      error: null,

      // Getters (computed properties)
      get poll() {
        return get().currentPoll;
      },
      get loading() {
        return get().isLoading;
      },

      // Actions
      setPoll: (poll: Poll) => {
        set((state) => ({
          currentPoll: poll,
          polls: {
            ...state.polls,
            [poll.id]: poll,
          },
          error: null,
        }));
      },

      updatePollOptions: (pollId: string, options: PollOption[]) => {
        set((state) => {
          const poll = state.polls[pollId];
          if (!poll) return state;

          const totalVotes = options.reduce(
            (sum, option) => sum + option.votes,
            0
          );
          const updatedOptions = options.map((option) => ({
            ...option,
            percentage: totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0,
          }));

          const updatedPoll = {
            ...poll,
            options: updatedOptions,
            totalVotes,
            updatedAt: new Date(),
          };

          return {
            polls: {
              ...state.polls,
              [pollId]: updatedPoll,
            },
            currentPoll:
              state.currentPoll?.id === pollId
                ? updatedPoll
                : state.currentPoll,
          };
        });
      },

      updateVoteCount: (pollId: string, optionId: string, newCount: number) => {
        set((state) => {
          const poll = state.polls[pollId];
          if (!poll) return state;

          const updatedOptions = poll.options.map((option) =>
            option.id === optionId
              ? { ...option, votes: Math.max(0, newCount) }
              : option
          );

          const totalVotes = updatedOptions.reduce(
            (sum, option) => sum + option.votes,
            0
          );
          const optionsWithPercentages = updatedOptions.map((option) => ({
            ...option,
            percentage: totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0,
          }));

          const updatedPoll = {
            ...poll,
            options: optionsWithPercentages,
            totalVotes,
            updatedAt: new Date(),
          };

          return {
            polls: {
              ...state.polls,
              [pollId]: updatedPoll,
            },
            currentPoll:
              state.currentPoll?.id === pollId
                ? updatedPoll
                : state.currentPoll,
          };
        });
      },

      incrementVoteCount: (pollId: string, optionId: string) => {
        const poll = get().polls[pollId];
        if (!poll) return;

        const option = poll.options.find((opt) => opt.id === optionId);
        if (option) {
          get().updateVoteCount(pollId, optionId, option.votes + 1);
        }
      },

      decrementVoteCount: (pollId: string, optionId: string) => {
        const poll = get().polls[pollId];
        if (!poll) return;

        const option = poll.options.find((opt) => opt.id === optionId);
        if (option) {
          get().updateVoteCount(
            pollId,
            optionId,
            Math.max(0, option.votes - 1)
          );
        }
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      clearPoll: () => {
        set({
          currentPoll: null,
          error: null,
        });
      },

      // Computed functions
      getTotalVotes: (pollId: string) => {
        const poll = get().polls[pollId];
        return poll ? poll.totalVotes : 0;
      },

      getOptionPercentage: (pollId: string, optionId: string) => {
        const poll = get().polls[pollId];
        if (!poll) return 0;

        const option = poll.options.find((opt) => opt.id === optionId);
        return option ? option.percentage : 0;
      },
    }),
    {
      name: "poll-store",
    }
  )
);
