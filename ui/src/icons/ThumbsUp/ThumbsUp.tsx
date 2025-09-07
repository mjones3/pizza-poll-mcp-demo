/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import React from "react";

interface Props {
  className: any;
}

export const ThumbsUp = ({ className }: Props): JSX.Element => {
  return (
    <svg
      className={`${className}`}
      fill="none"
      height="33"
      viewBox="0 0 32 33"
      width="32"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M9.33332 14.7309L14.6667 2.73087C15.7275 2.73087 16.7449 3.15229 17.4951 3.90244C18.2452 4.65258 18.6667 5.67 18.6667 6.73087V12.0642H26.2133C26.5999 12.0598 26.9827 12.1395 27.3354 12.2978C27.6881 12.4561 28.0021 12.6892 28.2558 12.9809C28.5095 13.2726 28.6967 13.616 28.8044 13.9872C28.9122 14.3584 28.938 14.7487 28.88 15.1309L27.04 27.1309C26.9436 27.7667 26.6206 28.3463 26.1305 28.7629C25.6405 29.1794 25.0164 29.4048 24.3733 29.3975H9.33332M9.33332 14.7309V29.3975M9.33332 14.7309H5.33332C4.62608 14.7309 3.9478 15.0118 3.4477 15.5119C2.94761 16.012 2.66666 16.6903 2.66666 17.3975V26.7309C2.66666 27.4381 2.94761 28.1164 3.4477 28.6165C3.9478 29.1166 4.62608 29.3975 5.33332 29.3975H9.33332"
        stroke="#1E1E1E"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
      />
    </svg>
  );
};
