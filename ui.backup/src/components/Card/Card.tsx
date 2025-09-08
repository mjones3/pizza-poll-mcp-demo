/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import PropTypes from "prop-types";
import React, { useCallback, useMemo } from "react";
import { Size32 } from "../../icons/Size32";
import { useVoting } from "../../hooks/useVoting";
import { usePollStore } from "../../stores/pollStore";
import { PollOption } from "../../stores/types";

interface Props {
  // Legacy props for backward compatibility
  asset?: boolean;
  button?: boolean;
  heading?: string;
  body?: string;
  assetType?: "icon";
  variant?: "stroke";
  direction?: "horizontal";
  className?: any;
  icon?: JSX.Element;
  text?: string;

  // New voting props
  pollId?: string;
  option?: PollOption;
  isVotingMode?: boolean;
  onVote?: (optionId: string) => void;
  disabled?: boolean;
}

export const Card = ({
  // Legacy props with defaults
  asset = true,
  button = true,
  heading = "Title",
  body = "Body text for whatever you'd like to say. Add main takeaway points, quotes, anecdotes, or even a very very short story. ",
  assetType,
  variant,
  direction,
  className,
  icon = <Size32 className="!relative !w-8 !h-8" />,
  text = "Button",

  // New voting props
  pollId,
  option,
  isVotingMode = false,
  onVote,
  disabled = false,
}: Props): JSX.Element => {
  const voting = useVoting(pollId || "");
  const { poll } = usePollStore();

  // Determine if this is a voting card
  const isVotingCard = isVotingMode && pollId && option;

  // Get current vote state for this option
  const isCurrentVote = useMemo(() => {
    return voting.currentVote === option?.id;
  }, [voting.currentVote, option?.id]);

  const isVotingInProgress = useMemo(() => {
    return voting.isVoting && isCurrentVote;
  }, [voting.isVoting, isCurrentVote]);

  const isPendingVote = useMemo(() => {
    return option ? voting.isPendingVote(option.id) : false;
  }, [voting.isPendingVote, option]);

  const hasOptimisticVote = useMemo(() => {
    return option ? voting.hasOptimisticVote(option.id) : false;
  }, [voting.hasOptimisticVote, option]);

  // Calculate display vote count (including optimistic updates)
  const displayVoteCount = useMemo(() => {
    if (!option) return 0;
    const baseVotes = option.votes;
    const optimisticVotes = voting.getOptimisticVoteCount(option.id);
    return baseVotes + optimisticVotes;
  }, [option, voting.getOptimisticVoteCount]);

  // Handle vote submission
  const handleVote = useCallback(() => {
    if (!option || !pollId || disabled || !voting.canVote()) {
      return;
    }

    if (isCurrentVote) {
      // If already voted for this option, don't allow re-voting
      return;
    }

    // Use custom onVote handler if provided, otherwise use voting hook
    if (onVote) {
      onVote(option.id);
    } else {
      if (voting.currentVote && voting.currentVote !== option.id) {
        // This is a vote change
        voting.changeVote(option.id);
      } else {
        // This is a new vote
        voting.castVote(option.id);
      }
    }
  }, [option, pollId, disabled, voting, isCurrentVote, onVote]);

  // Determine button state and styling
  const getButtonState = useCallback(() => {
    if (!isVotingCard) {
      return {
        text: text,
        disabled: disabled,
        className:
          "bg-color-background-neutral-tertiary border-color-border-neutral-secondary",
        ariaLabel: text,
      };
    }

    if (isVotingInProgress) {
      return {
        text: "Voting...",
        disabled: true,
        className: "bg-blue-100 border-blue-300 text-blue-600 cursor-wait",
        ariaLabel: `Voting for ${option?.text}`,
      };
    }

    if (disabled || !voting.canVote()) {
      return {
        text: "Vote",
        disabled: true,
        className:
          "bg-gray-100 border-gray-300 text-gray-400 cursor-not-allowed",
        ariaLabel: `Vote for ${option?.text} (disabled)`,
      };
    }

    if (isPendingVote) {
      return {
        text: "Pending...",
        disabled: true,
        className:
          "bg-yellow-100 border-yellow-300 text-yellow-600 cursor-wait",
        ariaLabel: `Vote for ${option?.text} pending`,
      };
    }

    if (isCurrentVote) {
      return {
        text: "Voted",
        disabled: true,
        className: "bg-green-100 border-green-500 text-green-700",
        ariaLabel: `You voted for ${option?.text}`,
      };
    }

    return {
      text: voting.currentVote ? "Change Vote" : "Vote",
      disabled: false,
      className:
        "bg-color-background-neutral-tertiary border-color-border-neutral-secondary hover:bg-blue-50 hover:border-blue-300 transition-colors",
      ariaLabel: `Vote for ${option?.text}`,
    };
  }, [
    isVotingCard,
    text,
    disabled,
    voting,
    isVotingInProgress,
    isPendingVote,
    isCurrentVote,
    option,
  ]);

  const buttonState = getButtonState();

  // Determine card styling based on vote state
  const getCardClassName = useCallback(() => {
    let baseClassName = `flex flex-wrap w-[440px] items-start gap-[var(--size-space-600)] pt-[var(--size-space-600)] pr-[var(--size-space-600)] pb-[var(--size-space-600)] pl-[var(--size-space-600)] relative bg-color-background-default-default rounded-[var(--size-radius-200)] border border-solid border-color-border-default-default transition-all duration-200 ${
      className || ""
    }`;

    if (isVotingCard) {
      if (isCurrentVote) {
        baseClassName += " ring-2 ring-green-500 border-green-500 bg-green-50";
      } else if (hasOptimisticVote) {
        baseClassName += " ring-2 ring-blue-500 border-blue-500 bg-blue-50";
      } else if (isPendingVote) {
        baseClassName +=
          " ring-2 ring-yellow-500 border-yellow-500 bg-yellow-50";
      } else {
        baseClassName +=
          " hover:border-blue-300 hover:shadow-md cursor-pointer";
      }
    }

    return baseClassName;
  }, [
    className,
    isVotingCard,
    isCurrentVote,
    hasOptimisticVote,
    isPendingVote,
  ]);

  // Use voting-specific content if in voting mode
  const displayHeading = isVotingCard ? option?.text || heading : heading;
  const displayBody = isVotingCard
    ? `${displayVoteCount} vote${
        displayVoteCount !== 1 ? "s" : ""
      } (${option?.percentage.toFixed(1)}%)`
    : body;
  const displayIcon =
    isVotingCard && option?.icon ? (
      <div className="text-4xl" role="img" aria-label={`${option.text} icon`}>
        {option.icon}
      </div>
    ) : (
      icon
    );

  return (
    <div
      className={getCardClassName()}
      role={isVotingCard ? "button" : undefined}
      tabIndex={isVotingCard && !disabled && voting.canVote() ? 0 : undefined}
      onClick={isVotingCard ? handleVote : undefined}
      onKeyDown={
        isVotingCard
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleVote();
              }
            }
          : undefined
      }
      aria-label={
        isVotingCard
          ? `Vote for ${option?.text}. Current votes: ${displayVoteCount}`
          : undefined
      }
    >
      {asset && <div className="flex-shrink-0">{displayIcon}</div>}

      <div className="flex flex-col min-w-40 items-start gap-[var(--size-space-400)] relative flex-1 grow">
        <div className="flex flex-col items-start gap-[var(--size-space-200)] relative self-stretch w-full flex-[0_0_auto]">
          <div className="relative self-stretch mt-[-1.00px] font-heading font-[number:var(--heading-font-weight)] text-color-text-default-default text-[length:var(--heading-font-size)] tracking-[var(--heading-letter-spacing)] leading-[var(--heading-line-height)] [font-style:var(--heading-font-style)]">
            {displayHeading}
          </div>

          <p className="relative self-stretch font-body-base font-[number:var(--body-base-font-weight)] text-color-text-default-secondary text-[length:var(--body-base-font-size)] tracking-[var(--body-base-letter-spacing)] leading-[var(--body-base-line-height)] [font-style:var(--body-base-font-style)]">
            {displayBody}
          </p>

          {/* Connection status indicator for voting cards */}
          {isVotingCard && !voting.isConnected && (
            <div className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 px-2 py-1 rounded">
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
              <span>Offline - votes will sync when reconnected</span>
            </div>
          )}
        </div>

        {button && (
          <div className="flex items-center gap-[var(--size-space-400)] relative self-stretch w-full flex-[0_0_auto]">
            <button
              className={`all-[unset] box-border inline-flex items-center justify-center gap-[var(--size-space-200)] pt-[var(--size-space-300)] pr-[var(--size-space-300)] pb-[var(--size-space-300)] pl-[var(--size-space-300)] relative flex-[0_0_auto] rounded-[var(--size-radius-200)] overflow-hidden border border-solid ${buttonState.className}`}
              disabled={buttonState.disabled}
              onClick={
                isVotingCard
                  ? (e) => {
                      e.stopPropagation(); // Prevent card click when button is clicked
                      handleVote();
                    }
                  : undefined
              }
              aria-label={buttonState.ariaLabel}
              aria-pressed={isVotingCard ? isCurrentVote : undefined}
            >
              {/* Loading spinner for voting states */}
              {(isVotingInProgress || isPendingVote) && (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-1"></div>
              )}

              <div className="relative w-fit mt-[-1.00px] font-single-line-body-base font-[number:var(--single-line-body-base-font-weight)] text-current text-[length:var(--single-line-body-base-font-size)] tracking-[var(--single-line-body-base-letter-spacing)] leading-[var(--single-line-body-base-line-height)] whitespace-nowrap [font-style:var(--single-line-body-base-font-style)]">
                {buttonState.text}
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Visual feedback overlay for optimistic updates */}
      {isVotingCard && hasOptimisticVote && (
        <div className="absolute inset-0 bg-blue-500 bg-opacity-5 rounded-[var(--size-radius-200)] pointer-events-none">
          <div className="absolute top-2 right-2 w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
        </div>
      )}
    </div>
  );
};

Card.propTypes = {
  asset: PropTypes.bool,
  button: PropTypes.bool,
  heading: PropTypes.string,
  body: PropTypes.string,
  assetType: PropTypes.oneOf(["icon"]),
  variant: PropTypes.oneOf(["stroke"]),
  direction: PropTypes.oneOf(["horizontal"]),
  text: PropTypes.string,
  pollId: PropTypes.string,
  option: PropTypes.object,
  isVotingMode: PropTypes.bool,
  onVote: PropTypes.func,
  disabled: PropTypes.bool,
};
