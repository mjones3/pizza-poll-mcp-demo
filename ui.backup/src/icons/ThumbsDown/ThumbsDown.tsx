/*
We're constantly improving the code you see. 
Please share your feedback here: https://form.asana.com/?k=uvp-HPgd3_hyoXRBw1IcNg&d=1152665201300829
*/

import React from "react";

interface Props {
  className: any;
}

export const ThumbsDown = ({ className }: Props): JSX.Element => {
  return (
    <svg
      className={`${className}`}
      fill="none"
      height="33"
      viewBox="0 0 32 33"
      width="32"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g clipPath="url(#clip0_27_84)">
        <path
          d="M22.6667 17.3976L17.3333 29.3976C16.2725 29.3976 15.2551 28.9761 14.5049 28.226C13.7548 27.4758 13.3333 26.4584 13.3333 25.3976V20.0642H5.78667C5.40012 20.0686 5.01725 19.9889 4.66457 19.8306C4.31189 19.6723 3.99785 19.4392 3.74419 19.1475C3.49053 18.8558 3.30333 18.5125 3.19555 18.1412C3.08777 17.77 3.06199 17.3797 3.12 16.9976L4.96 4.99756C5.05643 4.36168 5.37942 3.78208 5.86946 3.36555C6.3595 2.94902 6.98356 2.72362 7.62667 2.73089H22.6667M22.6667 17.3976V2.73089M22.6667 17.3976H26.2267C26.9813 17.4109 27.7145 17.1467 28.2872 16.6551C28.8599 16.1636 29.2322 15.4788 29.3333 14.7309V5.39756C29.2322 4.64963 28.8599 3.96489 28.2872 3.47331C27.7145 2.98174 26.9813 2.71754 26.2267 2.73089H22.6667"
          stroke="#1E1E1E"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="4"
        />
      </g>

      <defs>
        <clipPath id="clip0_27_84">
          <rect
            fill="white"
            height="32"
            transform="translate(0 0.064209)"
            width="32"
          />
        </clipPath>
      </defs>
    </svg>
  );
};
