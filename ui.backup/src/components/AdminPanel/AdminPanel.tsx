import React, { useState, useCallback } from "react";
import { apiService } from "../../services/apiService";

interface AdminPanelProps {
  onPollCreated?: (poll: {
    id: string;
    title: string;
    isActive: boolean;
  }) => void;
  onError?: (error: Error) => void;
}

interface PollFormData {
  title: string;
  description: string;
  options: Array<{ text: string; icon: string }>;
}

/**
 * AdminPanel - Poll creation and management interface
 */
export const AdminPanel: React.FC<AdminPanelProps> = ({
  onPollCreated,
  onError,
}) => {
  const [formData, setFormData] = useState<PollFormData>({
    title: "",
    description: "",
    options: [
      { text: "", icon: "🍕" },
      { text: "", icon: "🧀" },
    ],
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      if (!formData.title.trim()) {
        onError?.(new Error("Poll title is required"));
        return;
      }

      const validOptions = formData.options.filter((opt) => opt.text.trim());
      if (validOptions.length < 2) {
        onError?.(new Error("At least 2 options are required"));
        return;
      }

      setIsSubmitting(true);

      try {
        const pollData = {
          title: formData.title.trim(),
          description: formData.description.trim(),
          options: validOptions.map((opt, index) => ({
            id: `option-${index + 1}`,
            text: opt.text.trim(),
            icon: opt.icon,
          })),
        };

        const response = await apiService.createPoll(pollData);

        if (response.error) {
          throw new Error(response.error.message);
        }

        if (response.data) {
          onPollCreated?.({
            id: response.data.id,
            title: response.data.title,
            isActive: response.data.isActive,
          });

          // Reset form
          setFormData({
            title: "",
            description: "",
            options: [
              { text: "", icon: "🍕" },
              { text: "", icon: "🧀" },
            ],
          });
        }
      } catch (error) {
        onError?.(
          error instanceof Error ? error : new Error("Failed to create poll")
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [formData, onPollCreated, onError]
  );

  const addOption = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      options: [...prev.options, { text: "", icon: "🍕" }],
    }));
  }, []);

  const removeOption = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
    }));
  }, []);

  const updateOption = useCallback(
    (index: number, field: "text" | "icon", value: string) => {
      setFormData((prev) => ({
        ...prev,
        options: prev.options.map((opt, i) =>
          i === index ? { ...opt, [field]: value } : opt
        ),
      }));
    },
    []
  );

  return (
    <div className="max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Poll Title */}
        <div>
          <label
            htmlFor="title"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Poll Title *
          </label>
          <input
            type="text"
            id="title"
            value={formData.title}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, title: e.target.value }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="What should we order for lunch?"
            required
          />
        </div>

        {/* Poll Description */}
        <div>
          <label
            htmlFor="description"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Description (Optional)
          </label>
          <textarea
            id="description"
            value={formData.description}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            rows={3}
            placeholder="Add more details about your poll..."
          />
        </div>

        {/* Poll Options */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Options * (minimum 2)
          </label>
          <div className="space-y-3">
            {formData.options.map((option, index) => (
              <div key={index} className="flex items-center space-x-3">
                <input
                  type="text"
                  value={option.icon}
                  onChange={(e) => updateOption(index, "icon", e.target.value)}
                  className="w-12 px-2 py-2 text-center border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="🍕"
                />
                <input
                  type="text"
                  value={option.text}
                  onChange={(e) => updateOption(index, "text", e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={`Option ${index + 1}`}
                  required={index < 2}
                />
                {formData.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeOption(index)}
                    className="px-3 py-2 text-red-600 hover:text-red-800 focus:outline-none"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addOption}
            className="mt-3 px-4 py-2 text-sm text-blue-600 hover:text-blue-800 focus:outline-none"
          >
            + Add Option
          </button>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Creating Poll..." : "Create Poll"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminPanel;
