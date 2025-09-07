import type { Meta, StoryObj } from "@storybook/react";
import { TextContentTitle } from ".";

const meta: Meta<typeof TextContentTitle> = {
  title: "Components/TextContentTitle",
  component: TextContentTitle,

  argTypes: {
    align: {
      options: ["center"],
      control: { type: "select" },
    },
  },
};

export default meta;

type Story = StoryObj<typeof TextContentTitle>;

export const Default: Story = {
  args: {
    subtitle: "Subtitle",
    hasSubtitle: true,
    title: "Title",
    align: "center",
    className: {},
    divClassName: {},
    divClassNameOverride: {},
  },
};
