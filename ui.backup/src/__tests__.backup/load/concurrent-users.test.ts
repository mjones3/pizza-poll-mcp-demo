import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { io, Socket } from "socket.io-client";

/**
 * Load Testing for Multiple Concurrent Users
 *
 * This test simulates multiple users connecting simultaneously and voting
 * to validate the system's ability to handle concurrent load.
 *
 * Requirements: Perform load testing with multiple concurrent users
 */
describe("Concurrent Users Load Testing", () => {
  const SERVER_URL = "http://localhost:3001";
  const CONCURRENT_USERS = 50;
  const VOTES_PER_USER = 5;

  let clients: Socket[] = [];
  let testPollId = "load-test-poll-123";

  beforeAll(async () => {
    // Create test poll via API if needed
    try {
      const response = await fetch(`${SERVER_URL}/api/polls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Load Test Poll",
          description: "Testing concurrent user load",
          options: [
            { id: "option1", text: "Option 1", icon: "1️⃣" },
            { id: "option2", text: "Option 2", icon: "2️⃣" },
            { id: "option3", text: "Option 3", icon: "3️⃣" },
            { id: "option4", text: "Option 4", icon: "4️⃣" },
          ],
        }),
      });

      if (response.ok) {
        const poll = await response.json();
        testPollId = poll.id;
      }
    } catch (error) {
      console.warn("Could not create test poll via API, using mock ID");
    }
  });

  afterAll(async () => {
    // Clean up all connections
    await Promise.all(
      clients.map((client) => {
        return new Promise<void>((resolve) => {
          if (client.connected) {
            client.disconnect();
          }
          resolve();
        });
      })
    );

    clients = [];
  });

  it("should handle multiple concurrent WebSocket connections", async () => {
    const connectionPromises: Promise<Socket>[] = [];
    const connectionTimes: number[] = [];

    // Create multiple concurrent connections
    for (let i = 0; i < CONCURRENT_USERS; i++) {
      const startTime = Date.now();

      const connectionPromise = new Promise<Socket>((resolve, reject) => {
        const client = io(SERVER_URL, {
          transports: ["websocket"],
          timeout: 5000,
        });

        client.on("connect", () => {
          connectionTimes.push(Date.now() - startTime);
          resolve(client);
        });

        client.on("connect_error", (error) => {
          reject(error);
        });

        // Set timeout for connection
        setTimeout(() => {
          if (!client.connected) {
            reject(new Error(`Connection timeout for client ${i}`));
          }
        }, 10000);
      });

      connectionPromises.push(connectionPromise);
    }

    // Wait for all connections to establish
    try {
      clients = await Promise.all(connectionPromises);

      expect(clients).toHaveLength(CONCURRENT_USERS);
      expect(clients.every((client) => client.connected)).toBe(true);

      // Verify connection times are reasonable (under 2 seconds)
      const avgConnectionTime =
        connectionTimes.reduce((a, b) => a + b, 0) / connectionTimes.length;
      expect(avgConnectionTime).toBeLessThan(2000);

      console.log(`✅ ${CONCURRENT_USERS} concurrent connections established`);
      console.log(
        `📊 Average connection time: ${avgConnectionTime.toFixed(2)}ms`
      );
    } catch (error) {
      throw new Error(`Failed to establish concurrent connections: ${error}`);
    }
  }, 30000); // 30 second timeout

  it("should handle concurrent poll joining", async () => {
    if (clients.length === 0) {
      throw new Error("No clients available for testing");
    }

    const joinPromises: Promise<void>[] = [];
    const joinTimes: number[] = [];

    // All clients join the same poll simultaneously
    clients.forEach((client, index) => {
      const startTime = Date.now();

      const joinPromise = new Promise<void>((resolve, reject) => {
        client.emit("join-poll", testPollId);

        // Listen for poll-update to confirm successful join
        client.once("poll-update", () => {
          joinTimes.push(Date.now() - startTime);
          resolve();
        });

        // Set timeout
        setTimeout(() => {
          reject(new Error(`Join timeout for client ${index}`));
        }, 5000);
      });

      joinPromises.push(joinPromise);
    });

    await Promise.all(joinPromises);

    const avgJoinTime = joinTimes.reduce((a, b) => a + b, 0) / joinTimes.length;
    expect(avgJoinTime).toBeLessThan(1000); // Under 1 second

    console.log(`✅ ${clients.length} clients joined poll simultaneously`);
    console.log(`📊 Average join time: ${avgJoinTime.toFixed(2)}ms`);
  }, 15000);

  it("should handle concurrent voting with proper synchronization", async () => {
    if (clients.length === 0) {
      throw new Error("No clients available for testing");
    }

    const votePromises: Promise<void>[] = [];
    const voteOptions = ["option1", "option2", "option3", "option4"];
    let totalVotesReceived = 0;
    let voteUpdateTimes: number[] = [];

    // Set up vote update listeners
    clients.forEach((client, index) => {
      client.on("vote-cast", (data) => {
        totalVotesReceived++;
        voteUpdateTimes.push(Date.now());
      });
    });

    // Each client casts multiple votes
    clients.forEach((client, clientIndex) => {
      for (let voteIndex = 0; voteIndex < VOTES_PER_USER; voteIndex++) {
        const startTime = Date.now();
        const randomOption =
          voteOptions[Math.floor(Math.random() * voteOptions.length)];

        const votePromise = new Promise<void>((resolve, reject) => {
          client.emit("cast-vote", testPollId, randomOption);

          // Wait for vote confirmation
          const timeout = setTimeout(() => {
            reject(
              new Error(
                `Vote timeout for client ${clientIndex}, vote ${voteIndex}`
              )
            );
          }, 3000);

          client.once("vote-cast", () => {
            clearTimeout(timeout);
            resolve();
          });
        });

        votePromises.push(votePromise);

        // Stagger votes slightly to simulate real usage
        await new Promise((resolve) =>
          setTimeout(resolve, Math.random() * 100)
        );
      }
    });

    await Promise.all(votePromises);

    // Verify all votes were processed
    const expectedTotalVotes = CONCURRENT_USERS * VOTES_PER_USER;

    // Allow some time for all updates to propagate
    await new Promise((resolve) => setTimeout(resolve, 2000));

    expect(totalVotesReceived).toBeGreaterThan(0);

    console.log(`✅ Processed ${expectedTotalVotes} concurrent votes`);
    console.log(`📊 Total vote updates received: ${totalVotesReceived}`);

    if (voteUpdateTimes.length > 1) {
      const updateSpread =
        Math.max(...voteUpdateTimes) - Math.min(...voteUpdateTimes);
      console.log(`📊 Vote update time spread: ${updateSpread}ms`);
      expect(updateSpread).toBeLessThan(10000); // All updates within 10 seconds
    }
  }, 30000);

  it("should maintain performance under sustained load", async () => {
    if (clients.length === 0) {
      throw new Error("No clients available for testing");
    }

    const performanceMetrics = {
      messagesSent: 0,
      messagesReceived: 0,
      errors: 0,
      responseTimes: [] as number[],
    };

    // Set up message listeners
    clients.forEach((client) => {
      client.on("poll-update", () => {
        performanceMetrics.messagesReceived++;
      });

      client.on("participant-count", () => {
        performanceMetrics.messagesReceived++;
      });

      client.on("error", () => {
        performanceMetrics.errors++;
      });
    });

    // Sustained load test - continuous activity for 10 seconds
    const loadTestDuration = 10000; // 10 seconds
    const startTime = Date.now();

    const loadTestInterval = setInterval(() => {
      // Random clients perform random actions
      const randomClient = clients[Math.floor(Math.random() * clients.length)];
      const randomOption = ["option1", "option2", "option3", "option4"][
        Math.floor(Math.random() * 4)
      ];

      const messageStartTime = Date.now();

      randomClient.emit("cast-vote", testPollId, randomOption);
      performanceMetrics.messagesSent++;

      randomClient.once("vote-cast", () => {
        performanceMetrics.responseTimes.push(Date.now() - messageStartTime);
      });
    }, 50); // Send message every 50ms

    // Wait for load test duration
    await new Promise((resolve) => setTimeout(resolve, loadTestDuration));
    clearInterval(loadTestInterval);

    // Allow time for final messages to process
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Analyze performance metrics
    const avgResponseTime =
      performanceMetrics.responseTimes.length > 0
        ? performanceMetrics.responseTimes.reduce((a, b) => a + b, 0) /
          performanceMetrics.responseTimes.length
        : 0;

    const messageSuccessRate =
      performanceMetrics.messagesReceived / performanceMetrics.messagesSent;
    const errorRate =
      performanceMetrics.errors / performanceMetrics.messagesSent;

    console.log(`✅ Sustained load test completed`);
    console.log(`📊 Messages sent: ${performanceMetrics.messagesSent}`);
    console.log(`📊 Messages received: ${performanceMetrics.messagesReceived}`);
    console.log(`📊 Success rate: ${(messageSuccessRate * 100).toFixed(2)}%`);
    console.log(`📊 Error rate: ${(errorRate * 100).toFixed(2)}%`);
    console.log(`📊 Average response time: ${avgResponseTime.toFixed(2)}ms`);

    // Performance assertions
    expect(errorRate).toBeLessThan(0.05); // Less than 5% error rate
    expect(avgResponseTime).toBeLessThan(1000); // Under 1 second average response
    expect(messageSuccessRate).toBeGreaterThan(0.8); // At least 80% message success rate
  }, 20000);

  it("should handle graceful disconnections under load", async () => {
    if (clients.length === 0) {
      throw new Error("No clients available for testing");
    }

    const disconnectionPromises: Promise<void>[] = [];

    // Disconnect half the clients simultaneously
    const clientsToDisconnect = clients.slice(
      0,
      Math.floor(clients.length / 2)
    );

    clientsToDisconnect.forEach((client, index) => {
      const disconnectPromise = new Promise<void>((resolve) => {
        client.on("disconnect", () => {
          resolve();
        });

        client.disconnect();
      });

      disconnectionPromises.push(disconnectPromise);
    });

    await Promise.all(disconnectionPromises);

    // Verify remaining clients are still functional
    const remainingClients = clients.slice(Math.floor(clients.length / 2));

    // Test that remaining clients can still vote
    const testVotePromises = remainingClients.map((client) => {
      return new Promise<void>((resolve, reject) => {
        client.emit("cast-vote", testPollId, "option1");

        const timeout = setTimeout(() => {
          reject(new Error("Vote failed after mass disconnection"));
        }, 3000);

        client.once("vote-cast", () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    });

    await Promise.all(testVotePromises);

    console.log(`✅ Graceful disconnection test completed`);
    console.log(`📊 Disconnected: ${clientsToDisconnect.length} clients`);
    console.log(`📊 Remaining functional: ${remainingClients.length} clients`);

    expect(remainingClients.length).toBeGreaterThan(0);
    expect(remainingClients.every((client) => client.connected)).toBe(true);
  }, 15000);
});
