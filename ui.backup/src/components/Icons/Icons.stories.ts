import type { Meta, StoryObj } from "@storybook/react";
import { Icons } from ".";

const meta: Meta<typeof Icons> = {
  title: "Components/Icons",
  component: Icons,

  argTypes: {
    type: {
      options: ["progressing"],
      control: { type: "select" },
    },
  },
};

export default meta;

type Story = StoryObj<typeof Icons>;

export const Default: Story = {
  args: {
    type: "progressing",
    className: {},
    proggressingEllipseClassName: {},
  },
};
