import type { Meta, StoryObj } from "@storybook/react";
import { Card } from ".";

const meta: Meta<typeof Card> = {
  title: "Components/Card",
  component: Card,

  argTypes: {
    assetType: {
      options: ["icon"],
      control: { type: "select" },
    },
    variant: {
      options: ["stroke"],
      control: { type: "select" },
    },
    direction: {
      options: ["horizontal"],
      control: { type: "select" },
    },
  },
};

export default meta;

type Story = StoryObj<typeof Card>;

export const Default: Story = {
  args: {
    asset: true,
    button: true,
    heading: "Title",
    body: "Body text for whatever you’d like to say. Add main takeaway points, quotes, anecdotes, or even a very very short story. ",
    assetType: "icon",
    variant: "stroke",
    direction: "horizontal",
    className: {},
    text: "Button",
  },
};
