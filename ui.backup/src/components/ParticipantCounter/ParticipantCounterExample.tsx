import React, { useState } from "react";
import { ParticipantCounter } from "./ParticipantCounter";

/**
 * Example component demonstrating ParticipantCounter usage
 * This shows different configurations and states of the component
 */
export const ParticipantCounterExample: React.FC = () => {
  const [showTotalVotes, setShowTotalVotes] = useState(true);
  const [showEngagementMetrics, setShowEngagementMetrics] = useState(true);
  const [showActivityIndicator, setShowActivityIndicator] = useState(true);
  const [compact, setCompact] = useState(false);

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          ParticipantCounter Component
        </h1>
        <p className="text-gray-600 mb-8">
          Real-time participant count and engagement metrics for pizza polling
          sessions
        </p>

        {/* Controls */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Controls</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={showTotalVotes}
                onChange={(e) => setShowTotalVotes(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">Show Total Votes</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={showEngagementMetrics}
                onChange={(e) => setShowEngagementMetrics(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">Show Engagement</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={showActivityIndicator}
                onChange={(e) => setShowActivityIndicator(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">Show Activity</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={compact}
                onChange={(e) => setCompact(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">Compact Mode</span>
            </label>
          </div>
        </div>

        {/* Main Example */}
        <div className="bg-white p-6 rounded-lg border border-gray-200 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Interactive Example
          </h2>
          <ParticipantCounter
            showTotalVotes={showTotalVotes}
            showEngagementMetrics={showEngagementMetrics}
            showActivityIndicator={showActivityIndicator}
            compact={compact}
            className="max-w-md mx-auto"
          />
        </div>

        {/* Different States */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Full Display */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-md font-semibold text-gray-900 mb-4">
              Full Display
            </h3>
            <ParticipantCounter
              showTotalVotes={true}
              showEngagementMetrics={true}
              showActivityIndicator={true}
              compact={false}
            />
          </div>

          {/* Compact Display */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-md font-semibold text-gray-900 mb-4">
              Compact Display
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">In Header:</span>
                <ParticipantCounter
                  compact={true}
                  showTotalVotes={true}
                  showEngagementMetrics={false}
                  showActivityIndicator={true}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Minimal:</span>
                <ParticipantCounter
                  compact={true}
                  showTotalVotes={false}
                  showEngagementMetrics={false}
                  showActivityIndicator={false}
                />
              </div>
            </div>
          </div>

          {/* Without Votes */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-md font-semibold text-gray-900 mb-4">
              Participants Only
            </h3>
            <ParticipantCounter
              showTotalVotes={false}
              showEngagementMetrics={true}
              showActivityIndicator={true}
              compact={false}
            />
          </div>

          {/* Metrics Only */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-md font-semibold text-gray-900 mb-4">
              Metrics Focus
            </h3>
            <ParticipantCounter
              showTotalVotes={true}
              showEngagementMetrics={true}
              showActivityIndicator={false}
              compact={false}
            />
          </div>
        </div>

        {/* Usage Examples */}
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Usage Examples
          </h2>
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2">Basic Usage</h4>
              <code className="text-sm text-gray-700 bg-white p-2 rounded border block">
                {`<ParticipantCounter />`}
              </code>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2">Compact Mode</h4>
              <code className="text-sm text-gray-700 bg-white p-2 rounded border block">
                {`<ParticipantCounter compact={true} className="mb-4" />`}
              </code>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2">
                Custom Configuration
              </h4>
              <code className="text-sm text-gray-700 bg-white p-2 rounded border block">
                {`<ParticipantCounter 
  showTotalVotes={true}
  showEngagementMetrics={false}
  showActivityIndicator={true}
  pollId="my-poll-id"
/>`}
              </code>
            </div>
          </div>
        </div>

        {/* Features */}
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium text-gray-900">Real-time Updates</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Live participant count updates</li>
                <li>• Real-time vote count synchronization</li>
                <li>• Connection status awareness</li>
                <li>• Activity level indicators</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-gray-900">Engagement Metrics</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Participation rate calculation</li>
                <li>• Average votes per participant</li>
                <li>• Visual activity indicators</li>
                <li>• Progress bar visualization</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-gray-900">Display Options</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Full and compact modes</li>
                <li>• Configurable metric display</li>
                <li>• Responsive design</li>
                <li>• Custom styling support</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-gray-900">Accessibility</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• ARIA labels and roles</li>
                <li>• Semantic HTML structure</li>
                <li>• Screen reader support</li>
                <li>• Keyboard navigation</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ParticipantCounterExample;
