import type { Meta, StoryObj } from "@storybook/react";
import { ParticipantCounter } from "./ParticipantCounter";

const meta: Meta<typeof ParticipantCounter> = {
  title: "Components/ParticipantCounter",
  component: ParticipantCounter,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "A component that displays active participant count with real-time updates and engagement metrics for pizza polling sessions.",
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    className: {
      control: "text",
      description: "Additional CSS classes to apply to the component",
    },
    showTotalVotes: {
      control: "boolean",
      description: "Whether to show the total vote count",
      defaultValue: true,
    },
    showEngagementMetrics: {
      control: "boolean",
      description: "Whether to show engagement metrics like participation rate",
      defaultValue: true,
    },
    showActivityIndicator: {
      control: "boolean",
      description: "Whether to show the activity level indicator",
      defaultValue: true,
    },
    compact: {
      control: "boolean",
      description: "Whether to use compact display mode",
      defaultValue: false,
    },
    pollId: {
      control: "text",
      description: "Specific poll ID to display metrics for",
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// Default story
export const Default: Story = {
  args: {
    showTotalVotes: true,
    showEngagementMetrics: true,
    showActivityIndicator: true,
    compact: false,
  },
};

// Compact mode
export const Compact: Story = {
  args: {
    compact: true,
    showTotalVotes: true,
    showEngagementMetrics: false,
    showActivityIndicator: true,
  },
};

// Minimal display
export const Minimal: Story = {
  args: {
    showTotalVotes: false,
    showEngagementMetrics: false,
    showActivityIndicator: false,
    compact: false,
  },
};

// High activity scenario
export const HighActivity: Story = {
  args: {
    showTotalVotes: true,
    showEngagementMetrics: true,
    showActivityIndicator: true,
    compact: false,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Shows the component when there is high voting activity (80%+ participation rate)",
      },
    },
  },
};

// Low activity scenario
export const LowActivity: Story = {
  args: {
    showTotalVotes: true,
    showEngagementMetrics: true,
    showActivityIndicator: true,
    compact: false,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Shows the component when there is low voting activity (<20% participation rate)",
      },
    },
  },
};

// Compact with custom styling
export const CompactStyled: Story = {
  args: {
    compact: true,
    showTotalVotes: true,
    showEngagementMetrics: false,
    showActivityIndicator: true,
    className: "bg-blue-50 p-2 rounded-md border border-blue-200",
  },
};

// Full display without votes
export const WithoutVotes: Story = {
  args: {
    showTotalVotes: false,
    showEngagementMetrics: true,
    showActivityIndicator: true,
    compact: false,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Shows the component without displaying vote counts, focusing only on participant metrics",
      },
    },
  },
};

// Engagement metrics only
export const EngagementOnly: Story = {
  args: {
    showTotalVotes: true,
    showEngagementMetrics: true,
    showActivityIndicator: false,
    compact: false,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Shows the component with engagement metrics but without activity level indicators",
      },
    },
  },
};
