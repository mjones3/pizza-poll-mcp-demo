import React, { useState } from "react";
import { ConnectionStatus } from "./ConnectionStatus";

/**
 * Example component demonstrating different ConnectionStatus configurations
 * This can be used for development, testing, and documentation purposes
 */
export const ConnectionStatusExample: React.FC = () => {
  const [config, setConfig] = useState({
    showParticipantCount: true,
    showReconnectButton: true,
    showLastSync: false,
    compact: false,
  });

  const handleConfigChange = (key: keyof typeof config) => {
    setConfig((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleCustomReconnect = () => {
    console.log("Custom reconnect triggered");
    alert("Custom reconnect logic executed!");
  };

  const handleCustomDisconnect = () => {
    console.log("Custom disconnect triggered");
    alert("Custom disconnect logic executed!");
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">
          ConnectionStatus Component Examples
        </h1>
        <p className="text-gray-600 mb-6">
          Interactive examples showing different configurations of the
          ConnectionStatus component.
        </p>
      </div>

      {/* Configuration Controls */}
      <div className="bg-gray-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-3">Configuration</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(config).map(([key, value]) => (
            <label key={key} className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={value}
                onChange={() => handleConfigChange(key as keyof typeof config)}
                className="rounded"
              />
              <span className="text-sm capitalize">
                {key.replace(/([A-Z])/g, " $1").toLowerCase()}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Examples */}
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold mb-3">Default Configuration</h2>
          <ConnectionStatus {...config} />
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-3">Compact Mode</h2>
          <div className="flex items-center gap-4">
            <span>Status:</span>
            <ConnectionStatus compact={true} showReconnectButton={false} />
          </div>
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-3">With Custom Callbacks</h2>
          <ConnectionStatus
            {...config}
            onReconnect={handleCustomReconnect}
            onDisconnect={handleCustomDisconnect}
          />
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-3">Minimal Configuration</h2>
          <ConnectionStatus
            showParticipantCount={false}
            showReconnectButton={false}
            showLastSync={false}
          />
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-3">Full Configuration</h2>
          <ConnectionStatus
            showParticipantCount={true}
            showReconnectButton={true}
            showLastSync={true}
            className="border-2 border-blue-200"
          />
        </div>
      </div>

      {/* Usage Examples */}
      <div className="bg-gray-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-3">Usage Examples</h2>
        <div className="space-y-4 text-sm">
          <div>
            <h3 className="font-medium">In a Header:</h3>
            <code className="block bg-white p-2 rounded mt-1">
              {`<ConnectionStatus compact={true} showReconnectButton={false} />`}
            </code>
          </div>

          <div>
            <h3 className="font-medium">In a Poll Container:</h3>
            <code className="block bg-white p-2 rounded mt-1">
              {`<ConnectionStatus showLastSync={true} className="mb-4" />`}
            </code>
          </div>

          <div>
            <h3 className="font-medium">With Custom Handlers:</h3>
            <code className="block bg-white p-2 rounded mt-1">
              {`<ConnectionStatus onReconnect={customReconnect} onDisconnect={customDisconnect} />`}
            </code>
          </div>
        </div>
      </div>

      {/* Requirements Fulfilled */}
      <div className="bg-blue-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-3">Requirements Fulfilled</h2>
        <ul className="space-y-2 text-sm">
          <li>
            <strong>4.2:</strong> Visual indicators for voting activity and
            connection status
          </li>
          <li>
            <strong>9.2:</strong> Real-time participant count updates when users
            join or leave
          </li>
          <li>
            <strong>9.3:</strong> Connection status display for users
          </li>
          <li>
            <strong>12.1:</strong> Offline indicator and network interruption
            handling
          </li>
        </ul>
      </div>
    </div>
  );
};

export default ConnectionStatusExample;
