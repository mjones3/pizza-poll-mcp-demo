import { usePollStore } from "../pollStore";
import { Poll } from "../types";

// Mock poll data
const mockPoll: Poll = {
  id: "test-poll-1",
  title: "Favorite Pizza",
  description: "Choose your favorite pizza",
  options: [
    {
      id: "pepperoni",
      text: "Pepperoni",
      icon: "🍕",
      votes: 5,
      percentage: 50,
    },
    {
      id: "margherita",
      text: "Margherita",
      icon: "🍕",
      votes: 3,
      percentage: 30,
    },
    { id: "hawaiian", text: "Hawaiian", icon: "🍕", votes: 2, percentage: 20 },
  ],
  totalVotes: 10,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("PollStore", () => {
  beforeEach(() => {
    // Reset store state before each test
    usePollStore.setState({
      currentPoll: null,
      polls: {},
      isLoading: false,
      error: null,
    });
  });

  it("should set poll correctly", () => {
    const { setPoll, currentPoll, polls } = usePollStore.getState();

    setPoll(mockPoll);

    const state = usePollStore.getState();
    expect(state.currentPoll).toEqual(mockPoll);
    expect(state.polls[mockPoll.id]).toEqual(mockPoll);
    expect(state.error).toBeNull();
  });

  it("should update vote count correctly", () => {
    const { setPoll, updateVoteCount } = usePollStore.getState();

    setPoll(mockPoll);
    updateVoteCount("test-poll-1", "pepperoni", 8);

    const state = usePollStore.getState();
    const poll = state.polls["test-poll-1"];
    const pepperoniOption = poll.options.find((opt) => opt.id === "pepperoni");

    expect(pepperoniOption?.votes).toBe(8);
    expect(poll.totalVotes).toBe(13); // 8 + 3 + 2
  });

  it("should increment vote count correctly", () => {
    const { setPoll, incrementVoteCount } = usePollStore.getState();

    setPoll(mockPoll);
    incrementVoteCount("test-poll-1", "margherita");

    const state = usePollStore.getState();
    const poll = state.polls["test-poll-1"];
    const margheritaOption = poll.options.find(
      (opt) => opt.id === "margherita"
    );

    expect(margheritaOption?.votes).toBe(4); // 3 + 1
    expect(poll.totalVotes).toBe(11); // 5 + 4 + 2
  });

  it("should calculate percentages correctly", () => {
    const { setPoll, updateVoteCount } = usePollStore.getState();

    setPoll(mockPoll);
    updateVoteCount("test-poll-1", "pepperoni", 10);

    const state = usePollStore.getState();
    const poll = state.polls["test-poll-1"];
    const pepperoniOption = poll.options.find((opt) => opt.id === "pepperoni");

    // Total should be 10 + 3 + 2 = 15
    // Pepperoni should be 10/15 = 66.67%
    expect(pepperoniOption?.percentage).toBeCloseTo(66.67, 1);
  });

  it("should handle loading state", () => {
    const { setLoading } = usePollStore.getState();

    setLoading(true);
    expect(usePollStore.getState().isLoading).toBe(true);

    setLoading(false);
    expect(usePollStore.getState().isLoading).toBe(false);
  });

  it("should handle error state", () => {
    const { setError } = usePollStore.getState();
    const errorMessage = "Test error";

    setError(errorMessage);
    expect(usePollStore.getState().error).toBe(errorMessage);

    setError(null);
    expect(usePollStore.getState().error).toBeNull();
  });
});
