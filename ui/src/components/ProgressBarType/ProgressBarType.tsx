/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import PropTypes from "prop-types";
import React, { useEffect, useState, useRef } from "react";
import { Icons } from "../Icons";
import { usePollStore } from "../../stores/pollStore";
import { useVotingStore } from "../../stores/votingStore";
import { useConnectionStore } from "../../stores/connectionStore";

interface Props {
  className?: string;
  optionId: string;
  pollId: string;
  text?: string;
  showVoteCount?: boolean;
  showAnimation?: boolean;
}

export const ProgressBarType = ({
  className = "",
  optionId,
  pollId,
  text,
  showVoteCount = true,
  showAnimation = true,
}: Props): JSX.Element => {
  const poll = usePollStore((state) => state.polls[pollId]);
  const getOptionPercentage = usePollStore(
    (state) => state.getOptionPercentage
  );
  const getOptimisticVoteCount = useVotingStore(
    (state) => state.getOptimisticVoteCount
  );
  const isVoting = useVotingStore((state) => state.isVoting);
  const isConnected = useConnectionStore((state) => state.isConnected);
  const isReconnecting = useConnectionStore((state) => state.isReconnecting);

  const [animatedPercentage, setAnimatedPercentage] = useState(0);
  const [animatedVoteCount, setAnimatedVoteCount] = useState(0);
  const animationRef = useRef<number>();
  const previousPercentageRef = useRef(0);
  const previousVoteCountRef = useRef(0);

  // Get current option data
  const option = poll?.options?.find((opt) => opt.id === optionId);
  const baseVoteCount = option?.votes || 0;
  const optimisticVotes = getOptimisticVoteCount(optionId);
  const totalVoteCount = baseVoteCount + optimisticVotes;
  const currentPercentage = getOptionPercentage(pollId, optionId);

  // Format vote count for display
  const formatVoteCount = (count: number): string => {
    if (count === 0) return "No votes";
    if (count === 1) return "1 vote";
    if (count < 1000) return `${count} votes`;
    if (count < 1000000) return `${(count / 1000).toFixed(1)}k votes`;
    return `${(count / 1000000).toFixed(1)}M votes`;
  };

  // Format percentage for display
  const formatPercentage = (percentage: number): string => {
    if (percentage === 0) return "0%";
    if (percentage < 1) return "<1%";
    return `${Math.round(percentage)}%`;
  };

  // Animate percentage and vote count changes
  useEffect(() => {
    if (!showAnimation) {
      setAnimatedPercentage(currentPercentage);
      setAnimatedVoteCount(totalVoteCount);
      return;
    }

    const startPercentage = previousPercentageRef.current;
    const startVoteCount = previousVoteCountRef.current;
    const targetPercentage = currentPercentage;
    const targetVoteCount = totalVoteCount;

    const duration = 800; // 800ms animation
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Easing function for smooth animation
      const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
      const easedProgress = easeOutCubic(progress);

      // Interpolate values
      const newPercentage =
        startPercentage + (targetPercentage - startPercentage) * easedProgress;
      const newVoteCount = Math.round(
        startVoteCount + (targetVoteCount - startVoteCount) * easedProgress
      );

      setAnimatedPercentage(newPercentage);
      setAnimatedVoteCount(newVoteCount);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        previousPercentageRef.current = targetPercentage;
        previousVoteCountRef.current = targetVoteCount;
      }
    };

    // Cancel previous animation
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [currentPercentage, totalVoteCount, showAnimation]);

  // Cleanup animation on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Determine status text and icon type
  const getStatusInfo = () => {
    if (!isConnected && isReconnecting) {
      return { text: "Reconnecting...", iconType: "progressing" };
    }
    if (!isConnected) {
      return { text: "Offline", iconType: "default" };
    }
    if (isVoting) {
      return { text: "Voting...", iconType: "progressing" };
    }
    if (poll?.isActive) {
      return { text: "Live voting", iconType: "active" };
    }
    return { text: "Voting closed", iconType: "default" };
  };

  const statusInfo = getStatusInfo();
  const displayText = text || formatPercentage(animatedPercentage);
  const displaySubText = showVoteCount
    ? formatVoteCount(animatedVoteCount)
    : statusInfo.text;

  // Dynamic styling based on connection and voting state
  const getProgressBarColor = () => {
    if (!isConnected) return "bg-neutralgray-40";
    if (isVoting && optimisticVotes > 0) return "bg-green-500";
    if (poll?.isActive) return "bg-blueblue-70";
    return "bg-neutralgray-50";
  };

  const getContainerStyling = () => {
    let baseClasses =
      "flex w-[328px] h-20 items-center gap-2 px-6 py-4 relative bg-neutralwhite rounded-lg";

    if (!isConnected) {
      baseClasses += " opacity-75";
    }
    if (isVoting) {
      baseClasses += " ring-2 ring-blue-200 ring-opacity-50";
    }
    if (poll?.isActive && isConnected) {
      baseClasses += " shadow-sm";
    }

    return `${baseClasses} ${className}`;
  };

  return (
    <div className={getContainerStyling()}>
      <Icons
        className="!h-10 !border-2 !border-solid !w-10"
        proggressingEllipseClassName="!h-[9px] !rounded-[4.5px] !left-[13px] !w-[9px] !top-[13px]"
        type={statusInfo.iconType === "progressing" ? "progressing" : "default"}
      />
      <div className="flex flex-col items-start justify-center gap-1 relative flex-1 grow">
        <div className="inline-flex items-end gap-2 relative flex-[0_0_auto]">
          <div className="relative w-fit mt-[-1.00px] [font-family:'Lato',Helvetica] font-bold text-neutralgray-90 text-lg text-center tracking-[0] leading-7 whitespace-nowrap">
            {displayText}
          </div>

          <div className="inline-flex items-end gap-2.5 pt-0 pb-[3px] px-0 relative flex-[0_0_auto]">
            <div
              className={`relative w-fit mt-[-1.00px] [font-family:'Lato',Helvetica] font-medium text-[10px] text-center tracking-[0.50px] leading-4 whitespace-nowrap ${
                !isConnected
                  ? "text-neutralgray-40"
                  : isVoting
                  ? "text-blue-600"
                  : poll?.isActive
                  ? "text-neutralgray-60"
                  : "text-neutralgray-50"
              }`}
            >
              {displaySubText}
            </div>

            {/* Active voting indicator */}
            {poll?.isActive && isConnected && (
              <div
                className="w-2 h-2 bg-green-400 rounded-full animate-pulse"
                title="Live voting session"
              />
            )}

            {/* Optimistic vote indicator */}
            {optimisticVotes > 0 && (
              <div
                className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"
                title={`+${optimisticVotes} pending`}
              />
            )}
          </div>
        </div>

        <div className="flex h-2 items-center gap-2 pl-0 pr-0 py-0 relative self-stretch w-full bg-neutralgray-20 rounded-[64px] overflow-hidden">
          <div
            className={`relative h-full ${getProgressBarColor()} rounded-[64px] transition-all duration-300 ease-out`}
            style={{
              width: `${Math.min(animatedPercentage, 100)}%`,
              minWidth: animatedPercentage > 0 ? "4px" : "0px", // Minimum visible width when there are votes
            }}
          />
        </div>
      </div>
    </div>
  );
};

ProgressBarType.propTypes = {
  className: PropTypes.string,
  optionId: PropTypes.string.isRequired,
  pollId: PropTypes.string.isRequired,
  text: PropTypes.string,
  showVoteCount: PropTypes.bool,
  showAnimation: PropTypes.bool,
};
