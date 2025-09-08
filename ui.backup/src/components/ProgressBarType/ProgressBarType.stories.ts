import type { Meta, StoryObj } from "@storybook/react";
import { ProgressBarType } from ".";

const meta: Meta<typeof ProgressBarType> = {
  title: "Components/ProgressBarType",
  component: ProgressBarType,
  parameters: {
    docs: {
      description: {
        component:
          "Enhanced ProgressBarType component with real-time vote updates, smooth animations, and connection status indicators.",
      },
    },
  },
  argTypes: {
    optionId: {
      description: "Unique identifier for the poll option",
      control: "text",
    },
    pollId: {
      description: "Unique identifier for the poll",
      control: "text",
    },
    text: {
      description: "Custom text to display (overrides percentage)",
      control: "text",
    },
    showVoteCount: {
      description: "Whether to show vote count in subtitle",
      control: "boolean",
    },
    showAnimation: {
      description: "Whether to animate percentage changes",
      control: "boolean",
    },
    className: {
      description: "Additional CSS classes",
      control: "text",
    },
  },
};

export default meta;

type Story = StoryObj<typeof ProgressBarType>;

export const Default: Story = {
  args: {
    optionId: "option-1",
    pollId: "poll-1",
    showVoteCount: true,
    showAnimation: true,
    className: "",
  },
};

export const CustomText: Story = {
  args: {
    optionId: "option-1",
    pollId: "poll-1",
    text: "45%",
    showVoteCount: true,
    showAnimation: true,
  },
};

export const WithoutVoteCount: Story = {
  args: {
    optionId: "option-2",
    pollId: "poll-1",
    showVoteCount: false,
    showAnimation: true,
  },
};

export const WithoutAnimation: Story = {
  args: {
    optionId: "option-3",
    pollId: "poll-1",
    showVoteCount: true,
    showAnimation: false,
  },
};

export const HighPercentage: Story = {
  args: {
    optionId: "option-4",
    pollId: "poll-1",
    text: "87%",
    showVoteCount: true,
    showAnimation: true,
  },
};

export const LowPercentage: Story = {
  args: {
    optionId: "option-5",
    pollId: "poll-1",
    text: "3%",
    showVoteCount: true,
    showAnimation: true,
  },
};
