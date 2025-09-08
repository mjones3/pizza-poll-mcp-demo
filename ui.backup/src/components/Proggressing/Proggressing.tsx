/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import PropTypes from "prop-types";
import React from "react";

interface Props {
  step: "two" | "one";
  className: any;
  ellipseClassName: any;
}

export const Proggressing = ({
  step,
  className,
  ellipseClassName,
}: Props): JSX.Element => {
  return (
    <div className={`w-4 h-4 relative ${className}`}>
      <div
        className={`relative ${step === "two" ? "w-2" : "w-1"} ${step === "two" ? "left-1" : "left-1.5"} ${step === "two" ? "top-1" : "top-1.5"} ${step === "two" ? "h-2" : "h-1"} ${step === "two" ? "rounded" : "rounded-sm"} ${step === "one" ? "bg-blueblue-70" : ""} ${ellipseClassName}`}
      >
        {step === "two" && (
          <>
            <div className="absolute w-2 h-2 top-0 left-0 bg-blueblue-70 rounded opacity-[0.16]" />

            <div className="absolute w-1 h-1 top-0.5 left-0.5 bg-blueblue-70 rounded-sm" />
          </>
        )}
      </div>
    </div>
  );
};

Proggressing.propTypes = {
  step: PropTypes.oneOf(["two", "one"]),
};
