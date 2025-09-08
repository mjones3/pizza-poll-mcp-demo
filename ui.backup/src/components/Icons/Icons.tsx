/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import PropTypes from "prop-types";
import React from "react";
import { Proggressing } from "../Proggressing";

interface Props {
  type: "progressing";
  className: any;
  proggressingEllipseClassName: any;
}

export const Icons = ({
  type,
  className,
  proggressingEllipseClassName,
}: Props): JSX.Element => {
  return (
    <div
      className={`flex w-5 h-5 items-center justify-center p-0.5 relative bg-neutralwhite rounded-[64px] border border-solid border-blueblue-70 ${className}`}
    >
      <Proggressing
        className="!self-stretch !h-[unset] !flex-1 !grow !w-[unset]"
        ellipseClassName={proggressingEllipseClassName}
        step="one"
      />
    </div>
  );
};

Icons.propTypes = {
  type: PropTypes.oneOf(["progressing"]),
};
