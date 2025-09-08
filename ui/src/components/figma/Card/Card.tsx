import PropTypes from "prop-types";
import React from "react";

interface Props {
  asset?: boolean;
  button?: boolean;
  heading: string;
  body?: string;
  assetType?: "icon";
  variant?: "stroke";
  direction?: "horizontal";
  className?: string;
  icon?: JSX.Element;
  text?: string;
  onClick?: () => void;
  disabled?: boolean;
}

export const Card = ({
  asset = true,
  button = true,
  heading = "Title",
  body = "",
  className = "",
  icon,
  text = "Button",
  onClick,
  disabled = false,
}: Props): JSX.Element => {
  const handleClick = () => {
    if (!disabled && onClick) {
      onClick();
    }
  };

  return (
    <div
      className={`flex flex-wrap w-[440px] items-start gap-[var(--size-space-600)] pt-[var(--size-space-600)] pr-[var(--size-space-600)] pb-[var(--size-space-600)] pl-[var(--size-space-600)] relative bg-color-background-default-default rounded-[var(--size-radius-200)] border border-solid border-color-border-default-default cursor-pointer hover:shadow-lg transition-shadow ${
        disabled ? "opacity-60 cursor-not-allowed" : ""
      } ${className}`}
      onClick={handleClick}
    >
      {asset && icon && <>{icon}</>}

      <div className="flex flex-col min-w-40 items-start gap-[var(--size-space-400)] relative flex-1 grow">
        <div className="flex flex-col items-start gap-[var(--size-space-200)] relative self-stretch w-full flex-[0_0_auto]">
          <div className="relative self-stretch mt-[-1.00px] font-heading font-[number:var(--heading-font-weight)] text-color-text-default-default text-[length:var(--heading-font-size)] tracking-[var(--heading-letter-spacing)] leading-[var(--heading-line-height)] [font-style:var(--heading-font-style)]">
            {heading}
          </div>

          {body && (
            <p className="relative self-stretch font-body-base font-[number:var(--body-base-font-weight)] text-color-text-default-secondary text-[length:var(--body-base-font-size)] tracking-[var(--body-base-letter-spacing)] leading-[var(--body-base-line-height)] [font-style:var(--body-base-font-style)]">
              {body}
            </p>
          )}
        </div>

        {button && (
          <div className="flex items-center gap-[var(--size-space-400)] relative self-stretch w-full">
            <button
              className={`inline-flex items-center justify-center gap-[var(--size-space-200)] pt-[var(--size-space-300)] pr-[var(--size-space-300)] pb-[var(--size-space-300)] pl-[var(--size-space-300)] relative flex-[0_0_auto] bg-color-background-neutral-tertiary rounded-[var(--size-radius-200)] overflow-hidden border border-solid border-color-border-neutral-secondary hover:bg-color-background-neutral-tertiary-hover transition-colors ${
                disabled ? "cursor-not-allowed opacity-60" : ""
              }`}
              disabled={disabled}
            >
              <div className="relative w-fit mt-[-1.00px] font-single-line-body-base font-[number:var(--single-line-body-base-font-weight)] text-color-text-default-default text-[length:var(--single-line-body-base-font-size)] tracking-[var(--single-line-body-base-letter-spacing)] leading-[var(--single-line-body-base-line-height)] whitespace-nowrap [font-style:var(--single-line-body-base-font-style)]">
                {text}
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

Card.propTypes = {
  asset: PropTypes.bool,
  button: PropTypes.bool,
  heading: PropTypes.string,
  body: PropTypes.string,
  text: PropTypes.string,
  onClick: PropTypes.func,
  disabled: PropTypes.bool,
};
