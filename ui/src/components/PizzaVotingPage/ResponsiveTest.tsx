import React from "react";
import { PizzaVotingPage } from "./PizzaVotingPage";

/**
 * Simple test component to verify responsive design
 * This component can be used to manually test the responsive behavior
 */
export const ResponsiveTest: React.FC = () => {
  return (
    <div className="w-full">
      <div className="mb-8 p-4 bg-gray-100 rounded-lg">
        <h2 className="text-xl font-bold mb-4">Responsive Design Test</h2>
        <p className="text-sm text-gray-600 mb-2">
          This component tests the responsive behavior of the PizzaVotingPage.
        </p>
        <div className="text-xs text-gray-500">
          <p>• Desktop (lg+): Shows original Figma template layout</p>
          <p>• Mobile/Tablet (&lt; lg): Shows mobile-optimized layout</p>
          <p>• Touch targets are optimized for mobile interaction</p>
          <p>• Progress bars and text scale responsively</p>
        </div>
      </div>

      <PizzaVotingPage />
    </div>
  );
};

export default ResponsiveTest;
