export interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  text?: string;
  color?: "primary" | "white" | "gray";
}

export const LoadingSpinner = ({
  size = "md",
  className = "",
  text,
  color = "primary",
}: LoadingSpinnerProps) => {
  const getSizeClasses = () => {
    switch (size) {
      case "sm":
        return "w-4 h-4";
      case "md":
        return "w-6 h-6";
      case "lg":
        return "w-8 h-8";
      default:
        return "w-6 h-6";
    }
  };

  const getColorClasses = () => {
    switch (color) {
      case "primary":
        return "border-blue-500 border-t-transparent";
      case "white":
        return "border-white border-t-transparent";
      case "gray":
        return "border-gray-500 border-t-transparent";
      default:
        return "border-blue-500 border-t-transparent";
    }
  };

  const getTextSize = () => {
    switch (size) {
      case "sm":
        return "text-xs";
      case "md":
        return "text-sm";
      case "lg":
        return "text-base";
      default:
        return "text-sm";
    }
  };

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <div
        className={`animate-spin rounded-full border-2 ${getSizeClasses()} ${getColorClasses()}`}
        role="status"
        aria-label="Loading"
      />
      {text && <span className={`${getTextSize()} font-medium`}>{text}</span>}
    </div>
  );
};
