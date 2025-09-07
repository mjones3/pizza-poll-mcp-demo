import React from "react";
import { Card } from "./Card";
import { PollOption } from "../../stores/types";

/**
 * Example component demonstrating how to use the Card component in voting mode
 */
export const VotingCardExample: React.FC = () => {
  // Example poll options
  const pollOptions: PollOption[] = [
    {
      id: "pepperoni",
      text: "Pepperoni Pizza",
      icon: "🍕",
      votes: 15,
      percentage: 45.5,
    },
    {
      id: "margherita",
      text: "Margherita Pizza",
      icon: "🧀",
      votes: 12,
      percentage: 36.4,
    },
    {
      id: "hawaiian",
      text: "Hawaiian Pizza",
      icon: "🍍",
      votes: 6,
      percentage: 18.1,
    },
  ];

  const handleVote = (optionId: string) => {
    console.log(`Voted for option: ${optionId}`);
    // In a real app, this would trigger the voting logic
  };

  return (
    <div className="space-y-4 p-6">
      <h2 className="text-2xl font-bold mb-4">
        Pizza Poll - Vote for your favorite!
      </h2>

      <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {pollOptions.map((option) => (
          <Card
            key={option.id}
            pollId="example-poll"
            option={option}
            isVotingMode={true}
            onVote={handleVote}
            className="max-w-md"
          />
        ))}
      </div>

      <div className="mt-8">
        <h3 className="text-lg font-semibold mb-2">Legacy Card Example</h3>
        <Card
          heading="Traditional Card"
          body="This is how the Card component works in its original form, maintaining full backward compatibility."
          text="Learn More"
          className="max-w-md"
        />
      </div>
    </div>
  );
};

export default VotingCardExample;
