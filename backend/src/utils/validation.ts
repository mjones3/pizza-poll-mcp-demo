import { CreatePollRequest, UpdatePollRequest, VoteRequest } from "../types";

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export const validateCreatePoll = (data: any): ValidationResult => {
  const errors: string[] = [];

  // Check if data exists
  if (!data) {
    return { isValid: false, errors: ["Request body is required"] };
  }

  // Validate title
  if (!data.title || typeof data.title !== "string") {
    errors.push("Title is required and must be a string");
  } else if (data.title.trim().length === 0) {
    errors.push("Title cannot be empty");
  } else if (data.title.length > 255) {
    errors.push("Title must be 255 characters or less");
  }

  // Validate description (optional)
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== "string") {
      errors.push("Description must be a string");
    } else if (data.description.length > 1000) {
      errors.push("Description must be 1000 characters or less");
    }
  }

  // Validate options
  if (!data.options || !Array.isArray(data.options)) {
    errors.push("Options are required and must be an array");
  } else {
    if (data.options.length < 2) {
      errors.push("At least 2 options are required");
    } else if (data.options.length > 10) {
      errors.push("Maximum 10 options allowed");
    }

    data.options.forEach((option: any, index: number) => {
      if (!option || typeof option !== "object") {
        errors.push(`Option ${index + 1} must be an object`);
        return;
      }

      if (!option.id || typeof option.id !== "string") {
        errors.push(`Option ${index + 1} must have a valid id`);
      }

      if (!option.text || typeof option.text !== "string") {
        errors.push(`Option ${index + 1} must have valid text`);
      } else if (option.text.trim().length === 0) {
        errors.push(`Option ${index + 1} text cannot be empty`);
      } else if (option.text.length > 100) {
        errors.push(`Option ${index + 1} text must be 100 characters or less`);
      }

      if (!option.icon || typeof option.icon !== "string") {
        errors.push(`Option ${index + 1} must have a valid icon`);
      }
    });

    // Check for duplicate option IDs
    const optionIds = data.options.map((opt: any) => opt.id).filter(Boolean);
    const uniqueIds = new Set(optionIds);
    if (optionIds.length !== uniqueIds.size) {
      errors.push("Option IDs must be unique");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validateUpdatePoll = (data: any): ValidationResult => {
  const errors: string[] = [];

  // Check if data exists
  if (!data) {
    return { isValid: false, errors: ["Request body is required"] };
  }

  // At least one field must be provided
  if (
    !data.title &&
    !data.description &&
    !data.options &&
    data.isActive === undefined
  ) {
    errors.push("At least one field must be provided for update");
  }

  // Validate title if provided
  if (data.title !== undefined) {
    if (typeof data.title !== "string") {
      errors.push("Title must be a string");
    } else if (data.title.trim().length === 0) {
      errors.push("Title cannot be empty");
    } else if (data.title.length > 255) {
      errors.push("Title must be 255 characters or less");
    }
  }

  // Validate description if provided
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== "string") {
      errors.push("Description must be a string");
    } else if (data.description.length > 1000) {
      errors.push("Description must be 1000 characters or less");
    }
  }

  // Validate isActive if provided
  if (data.isActive !== undefined && typeof data.isActive !== "boolean") {
    errors.push("isActive must be a boolean");
  }

  // Validate options if provided
  if (data.options !== undefined) {
    if (!Array.isArray(data.options)) {
      errors.push("Options must be an array");
    } else {
      if (data.options.length < 2) {
        errors.push("At least 2 options are required");
      } else if (data.options.length > 10) {
        errors.push("Maximum 10 options allowed");
      }

      data.options.forEach((option: any, index: number) => {
        if (!option || typeof option !== "object") {
          errors.push(`Option ${index + 1} must be an object`);
          return;
        }

        if (!option.id || typeof option.id !== "string") {
          errors.push(`Option ${index + 1} must have a valid id`);
        }

        if (!option.text || typeof option.text !== "string") {
          errors.push(`Option ${index + 1} must have valid text`);
        } else if (option.text.trim().length === 0) {
          errors.push(`Option ${index + 1} text cannot be empty`);
        } else if (option.text.length > 100) {
          errors.push(
            `Option ${index + 1} text must be 100 characters or less`
          );
        }

        if (!option.icon || typeof option.icon !== "string") {
          errors.push(`Option ${index + 1} must have a valid icon`);
        }
      });

      // Check for duplicate option IDs
      const optionIds = data.options.map((opt: any) => opt.id).filter(Boolean);
      const uniqueIds = new Set(optionIds);
      if (optionIds.length !== uniqueIds.size) {
        errors.push("Option IDs must be unique");
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validateVoteRequest = (data: any): ValidationResult => {
  const errors: string[] = [];

  // Check if data exists
  if (!data) {
    return { isValid: false, errors: ["Request body is required"] };
  }

  // Validate pollId
  if (!data.pollId || typeof data.pollId !== "string") {
    errors.push("Poll ID is required and must be a string");
  } else if (data.pollId.trim().length === 0) {
    errors.push("Poll ID cannot be empty");
  }

  // Validate optionId
  if (!data.optionId || typeof data.optionId !== "string") {
    errors.push("Option ID is required and must be a string");
  } else if (data.optionId.trim().length === 0) {
    errors.push("Option ID cannot be empty");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validateSessionId = (sessionId: any): ValidationResult => {
  const errors: string[] = [];

  if (typeof sessionId !== "string") {
    errors.push("Session ID is required and must be a string");
  } else if (sessionId.trim().length === 0) {
    errors.push("Session ID cannot be empty");
  } else if (sessionId.length > 255) {
    errors.push("Session ID must be 255 characters or less");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validatePollId = (pollId: any): ValidationResult => {
  const errors: string[] = [];

  if (typeof pollId !== "string") {
    errors.push("Poll ID is required and must be a string");
  } else if (pollId.trim().length === 0) {
    errors.push("Poll ID cannot be empty");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validateWebSocketEvent = (
  eventName: string,
  data: any
): ValidationResult => {
  const errors: string[] = [];

  // Validate event name
  if (!eventName || typeof eventName !== "string") {
    errors.push("Event name is required and must be a string");
  }

  // Validate data payload
  if (!data || typeof data !== "object") {
    errors.push("Event data is required and must be an object");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validateOptionExists = (
  optionId: string,
  options: any[]
): ValidationResult => {
  const errors: string[] = [];

  if (!Array.isArray(options)) {
    errors.push("Options must be an array");
    return { isValid: false, errors };
  }

  const optionExists = options.some((option) => option.id === optionId);
  if (!optionExists) {
    errors.push(`Option with ID '${optionId}' does not exist`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validatePollIsActive = (poll: any): ValidationResult => {
  const errors: string[] = [];

  if (!poll) {
    errors.push("Poll not found");
  } else if (!poll.isActive) {
    errors.push("Poll is not active");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};
