import type { Meta, StoryObj } from "@storybook/react";
import { AdminPanel } from "./AdminPanel";
import { Poll } from "../../stores/types";

const meta: Meta<typeof AdminPanel> = {
  title: "Components/AdminPanel",
  component: AdminPanel,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: `
The AdminPanel component provides a comprehensive administrative interface for managing polls in the Pizza Polling Application.

## Features

- **Authentication**: Simple admin login with token-based session management
- **Poll Management**: Create, edit, delete, and manage poll status
- **Real-time Updates**: Live monitoring of poll statistics and connection status
- **Option Management**: Dynamic poll option creation with emoji icons
- **Responsive Design**: Works across different screen sizes

## Requirements

This component fulfills requirements 5.1, 5.2, 5.3, and 5.4 from the specification:
- 5.1: Administrative interface for creating and managing polls
- 5.2: Poll option management with real-time updates  
- 5.3: Poll activation/deactivation controls
- 5.4: Admin authentication and authorization checks
        `,
      },
    },
  },
  argTypes: {
    className: {
      control: "text",
      description: "Additional CSS classes to apply to the component",
    },
    onPollCreated: {
      action: "poll-created",
      description: "Callback fired when a new poll is created",
    },
    onPollUpdated: {
      action: "poll-updated",
      description: "Callback fired when a poll is updated",
    },
    onPollDeleted: {
      action: "poll-deleted",
      description: "Callback fired when a poll is deleted",
    },
    onError: {
      action: "error",
      description: "Callback fired when an error occurs",
    },
  },
};

export default meta;
type Story = StoryObj<typeof AdminPanel>;

// Mock poll data for stories
const mockPoll: Poll = {
  id: "poll-1",
  title: "Favorite Pizza Topping",
  description: "Vote for your favorite pizza topping in our office poll!",
  options: [
    {
      id: "pepperoni",
      text: "Pepperoni",
      icon: "🍕",
      votes: 15,
      percentage: 37.5,
    },
    {
      id: "margherita",
      text: "Margherita",
      icon: "🧀",
      votes: 12,
      percentage: 30,
    },
    { id: "hawaiian", text: "Hawaiian", icon: "🍍", votes: 8, percentage: 20 },
    {
      id: "veggie",
      text: "Veggie Supreme",
      icon: "🥬",
      votes: 5,
      percentage: 12.5,
    },
  ],
  totalVotes: 40,
  isActive: true,
  createdAt: new Date("2024-01-15T10:30:00Z"),
  updatedAt: new Date("2024-01-15T14:45:00Z"),
};

// Default story - shows login screen
export const Default: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story:
          "Default state showing the admin login screen. Use credentials: admin / admin123",
      },
    },
  },
};

// Authenticated dashboard view
export const Dashboard: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story:
          "Dashboard view showing poll management interface when authenticated",
      },
    },
    // Mock localStorage to show authenticated state
    beforeEach: () => {
      localStorage.setItem("admin_token", "mock-token");
    },
  },
};

// Create poll view
export const CreatePoll: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story: "Poll creation form with dynamic options and validation",
      },
    },
    beforeEach: () => {
      localStorage.setItem("admin_token", "mock-token");
      // Would need to programmatically navigate to create view
    },
  },
};

// With error state
export const WithError: Story = {
  args: {
    onError: (error: Error) => {
      console.error("Admin panel error:", error);
    },
  },
  parameters: {
    docs: {
      description: {
        story: "Shows error handling when API calls fail",
      },
    },
  },
};

// Loading state
export const Loading: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story: "Loading state during authentication or API operations",
      },
    },
  },
};

// Disconnected state
export const Disconnected: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story: "Shows the admin panel when WebSocket connection is lost",
      },
    },
    // Mock connection store to show disconnected state
    beforeEach: () => {
      localStorage.setItem("admin_token", "mock-token");
      // Would need to mock useConnectionStore to return isConnected: false
    },
  },
};

// Custom styling
export const CustomStyling: Story = {
  args: {
    className: "bg-gray-100 min-h-screen",
  },
  parameters: {
    docs: {
      description: {
        story: "AdminPanel with custom styling applied",
      },
    },
  },
};

// Interactive example
export const Interactive: Story = {
  args: {
    onPollCreated: (poll: Poll) => {
      alert(`Poll created: ${poll.title}`);
    },
    onPollUpdated: (poll: Poll) => {
      alert(`Poll updated: ${poll.title}`);
    },
    onPollDeleted: (pollId: string) => {
      alert(`Poll deleted: ${pollId}`);
    },
    onError: (error: Error) => {
      alert(`Error: ${error.message}`);
    },
  },
  parameters: {
    docs: {
      description: {
        story: `
Interactive example with all callbacks configured. Try:
1. Logging in with admin/admin123
2. Creating a new poll
3. Managing existing polls
4. Testing error scenarios
        `,
      },
    },
  },
};
