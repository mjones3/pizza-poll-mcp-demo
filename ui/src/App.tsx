import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { PizzaVotingPage } from "./components/PizzaVotingPage";

const App: React.FC = () => {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Routes>
          {/* Main pizza voting route */}
          <Route path="/pizza-poll" element={<PizzaVotingPage />} />

          {/* Default route redirects to pizza poll */}
          <Route path="/" element={<Navigate to="/pizza-poll" replace />} />

          {/* Health check route for monitoring */}
          <Route path="/health" element={<HealthCheck />} />

          {/* Catch-all route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  );
};

// Health check component for monitoring
const HealthCheck: React.FC = () => {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-green-600">Frontend Healthy</h1>
        <p className="text-gray-600 mt-2">Pizza Voting App is running</p>
        <div className="mt-4 text-sm text-gray-500">
          <p>Version: {import.meta.env.VITE_APP_VERSION || "1.0.0"}</p>
          <p>Environment: {import.meta.env.MODE}</p>
        </div>
      </div>
    </div>
  );
};

// 404 Not Found component
const NotFound: React.FC = () => {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-800">404</h1>
        <p className="text-gray-600 mt-2">Page not found</p>
        <a
          href="/pizza-poll"
          className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
        >
          Go to Pizza Poll
        </a>
      </div>
    </div>
  );
};

export default App;
