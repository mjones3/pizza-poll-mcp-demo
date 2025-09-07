import React, { ReactNode } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { useConnectionStore } from "../../stores/connectionStore";

interface WebSocketErrorBoundaryProps {
  children: ReactNode;
}

export const WebSocketErrorBoundary: React.FC<WebSocketErrorBoundaryProps> = ({
  children,
}) => {
  const { isConnected, getConnectionStatusText } = useConnectionStore();

  const handleWebSocketError = (error: Error) => {
    console.error("WebSocket component error:", error);

    // Log WebSocket-specific error details
    const errorData = {
      type: "WEBSOCKET_COMPONENT_ERROR",
      message: error.message,
      stack: error.stack,
      connectionStatus: isConnected,
      timestamp: new Date().toISOString(),
    };

    console.error("WebSocket Error Data:", errorData);
  };

  const fallbackUI = (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 m-4">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <svg
            className="h-5 w-5 text-yellow-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
            />
          </svg>
        </div>
        <div className="ml-3">
          <h3 className="text-sm font-medium text-yellow-800">
            Real-time Connection Issue
          </h3>
          <div className="mt-2 text-sm text-yellow-700">
            <p>
              There was a problem with the real-time connection. Status:{" "}
              {getConnectionStatusText()}
            </p>
            <p className="mt-1">
              You can still view poll data, but live updates may not work
              properly.
            </p>
          </div>
          <div className="mt-3">
            <button
              onClick={() => window.location.reload()}
              className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded text-sm hover:bg-yellow-200 transition-colors"
            >
              Refresh Connection
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <ErrorBoundary fallback={fallbackUI} onError={handleWebSocketError}>
      {children}
    </ErrorBoundary>
  );
};
