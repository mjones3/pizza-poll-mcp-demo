import React, { useState } from "react";
import { AdminPanel } from "./AdminPanel";
import { Poll } from "../../stores/types";

/**
 * AdminPanelExample - Example usage of the AdminPanel component
 *
 * This component demonstrates how to integrate the AdminPanel
 * with proper event handling and state management.
 */
export const AdminPanelExample: React.FC = () => {
  const [notifications, setNotifications] = useState<string[]>([]);

  const addNotification = (message: string) => {
    setNotifications((prev) => [...prev, message]);
    // Auto-remove notification after 5 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.slice(1));
    }, 5000);
  };

  const handlePollCreated = (poll: Poll) => {
    console.log("Poll created:", poll);
    addNotification(`✅ Poll "${poll.title}" created successfully!`);
  };

  const handlePollUpdated = (poll: Poll) => {
    console.log("Poll updated:", poll);
    addNotification(`📝 Poll "${poll.title}" updated successfully!`);
  };

  const handlePollDeleted = (pollId: string) => {
    console.log("Poll deleted:", pollId);
    addNotification(`🗑️ Poll deleted successfully!`);
  };

  const handleError = (error: Error) => {
    console.error("Admin panel error:", error);
    addNotification(`❌ Error: ${error.message}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Notification Toast */}
      {notifications.length > 0 && (
        <div className="fixed top-4 right-4 z-50 space-y-2">
          {notifications.map((notification, index) => (
            <div
              key={index}
              className="bg-white border border-gray-200 rounded-lg shadow-lg p-4 max-w-sm animate-slide-in"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-800">{notification}</span>
                <button
                  onClick={() =>
                    setNotifications((prev) =>
                      prev.filter((_, i) => i !== index)
                    )
                  }
                  className="text-gray-400 hover:text-gray-600 ml-2"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin Panel */}
      <AdminPanel
        onPollCreated={handlePollCreated}
        onPollUpdated={handlePollUpdated}
        onPollDeleted={handlePollDeleted}
        onError={handleError}
        className="admin-panel-example"
      />

      {/* Development Info */}
      <div className="fixed bottom-4 left-4 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800 max-w-xs">
        <div className="font-semibold mb-1">Development Mode</div>
        <div>Login: admin / admin123</div>
        <div>Check console for event logs</div>
      </div>

      <style jsx>{`
        @keyframes slide-in {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }

        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default AdminPanelExample;
