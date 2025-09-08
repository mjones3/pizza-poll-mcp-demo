import type { Meta, StoryObj } from "@storybook/react";
import { Proggressing } from ".";

const meta: Meta<typeof Proggressing> = {
  title: "Components/Proggressing",
  component: Proggressing,

  argTypes: {
    step: {
      options: ["two", "one"],
      control: { type: "select" },
    },
  },
};

export default meta;

type Story = StoryObj<typeof Proggressing>;

export const Default: Story = {
  args: {
    step: "two",
    className: {},
    ellipseClassName: {},
  },
};
