/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import PropTypes from "prop-types";
import React from "react";
import { Icons } from "../Icons";

interface Props {
  className: any;
  text: string;
  text1: string;
}

export const ProgressBarType = ({
  className,
  text = "30%",
  text1 = "Shipping ...",
}: Props): JSX.Element => {
  return (
    <div
      className={`flex w-[328px] h-20 items-center gap-2 px-6 py-4 relative bg-neutralwhite rounded-lg ${className}`}
    >
      <Icons
        className="!h-10 !border-2 !border-solid !w-10"
        proggressingEllipseClassName="!h-[9px] !rounded-[4.5px] !left-[13px] !w-[9px] !top-[13px]"
        type="progressing"
      />
      <div className="flex flex-col items-start justify-center gap-1 relative flex-1 grow">
        <div className="inline-flex items-end gap-2 relative flex-[0_0_auto]">
          <div className="relative w-fit mt-[-1.00px] [font-family:'Lato',Helvetica] font-bold text-neutralgray-90 text-lg text-center tracking-[0] leading-7 whitespace-nowrap">
            {text}
          </div>

          <div className="inline-flex items-end gap-2.5 pt-0 pb-[3px] px-0 relative flex-[0_0_auto]">
            <div className="relative w-fit mt-[-1.00px] [font-family:'Lato',Helvetica] font-medium text-neutralgray-60 text-[10px] text-center tracking-[0.50px] leading-4 whitespace-nowrap">
              {text1}
            </div>
          </div>
        </div>

        <div className="flex h-2 items-center gap-2 pl-0 pr-[155px] py-0 relative self-stretch w-full bg-neutralgray-20 rounded-[64px] overflow-hidden">
          <div className="relative flex-1 self-stretch grow bg-blueblue-70 rounded-[64px]" />
        </div>
      </div>
    </div>
  );
};

ProgressBarType.propTypes = {
  text: PropTypes.string,
  text1: PropTypes.string,
};
