import type { Meta, StoryObj } from "@storybook/react";
import { ProgressBarType } from ".";

const meta: Meta<typeof ProgressBarType> = {
  title: "Components/ProgressBarType",
  component: ProgressBarType,
};

export default meta;

type Story = StoryObj<typeof ProgressBarType>;

export const Default: Story = {
  args: {
    className: {},
    text: "30%",
    text1: "Shipping ...",
  },
};
