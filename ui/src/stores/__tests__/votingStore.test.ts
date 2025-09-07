import { useVotingStore } from "../votingStore";

describe("VotingStore", () => {
  beforeEach(() => {
    // Reset store state before each test
    useVotingStore.setState({
      currentVote: undefined,
      isVoting: false,
      lastVoteTime: undefined,
      optimisticVotes: {},
      pendingVotes: [],
    });
  });

  it("should set current vote correctly", () => {
    const { setCurrentVote } = useVotingStore.getState();

    setCurrentVote("pepperoni");

    const state = useVotingStore.getState();
    expect(state.currentVote).toBe("pepperoni");
    expect(state.lastVoteTime).toBeInstanceOf(Date);
  });

  it("should handle optimistic votes", () => {
    const { addOptimisticVote, getOptimisticVoteCount, hasOptimisticVote } =
      useVotingStore.getState();

    addOptimisticVote("pepperoni");
    addOptimisticVote("pepperoni");
    addOptimisticVote("margherita");

    expect(getOptimisticVoteCount("pepperoni")).toBe(2);
    expect(getOptimisticVoteCount("margherita")).toBe(1);
    expect(hasOptimisticVote("pepperoni")).toBe(true);
    expect(hasOptimisticVote("hawaiian")).toBe(false);
  });

  it("should remove optimistic votes correctly", () => {
    const { addOptimisticVote, removeOptimisticVote, getOptimisticVoteCount } =
      useVotingStore.getState();

    addOptimisticVote("pepperoni");
    addOptimisticVote("pepperoni");

    removeOptimisticVote("pepperoni");
    expect(getOptimisticVoteCount("pepperoni")).toBe(1);

    removeOptimisticVote("pepperoni");
    expect(getOptimisticVoteCount("pepperoni")).toBe(0);
  });

  it("should handle pending votes", () => {
    const { addPendingVote, removePendingVote, hasPendingVotes } =
      useVotingStore.getState();

    addPendingVote("pepperoni");
    addPendingVote("margherita");

    expect(hasPendingVotes()).toBe(true);
    expect(useVotingStore.getState().pendingVotes).toEqual([
      "pepperoni",
      "margherita",
    ]);

    removePendingVote("pepperoni");
    expect(useVotingStore.getState().pendingVotes).toEqual(["margherita"]);

    removePendingVote("margherita");
    expect(hasPendingVotes()).toBe(false);
  });

  it("should clear optimistic votes", () => {
    const { addOptimisticVote, clearOptimisticVotes } =
      useVotingStore.getState();

    addOptimisticVote("pepperoni");
    addOptimisticVote("margherita");

    clearOptimisticVotes();

    const state = useVotingStore.getState();
    expect(state.optimisticVotes).toEqual({});
  });

  it("should rollback optimistic vote", () => {
    const {
      addOptimisticVote,
      rollbackOptimisticVote,
      getOptimisticVoteCount,
    } = useVotingStore.getState();

    addOptimisticVote("pepperoni");
    addOptimisticVote("pepperoni");

    rollbackOptimisticVote("pepperoni");
    expect(getOptimisticVoteCount("pepperoni")).toBe(1);
  });

  it("should handle voting state", () => {
    const { setVoting } = useVotingStore.getState();

    setVoting(true);
    expect(useVotingStore.getState().isVoting).toBe(true);

    setVoting(false);
    expect(useVotingStore.getState().isVoting).toBe(false);
  });
});
