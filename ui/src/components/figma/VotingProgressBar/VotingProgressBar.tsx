import PropTypes from "prop-types";
import { Icons } from "../Icons/Icons";

interface Props {
  className?: string;
  percentage?: number;
  text?: string;
  label?: string;
}

export const VotingProgressBar = ({
  className,
  percentage = 0,
  text = "0%",
  label = "Votes",
}: Props) => {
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
              {label}
            </div>
          </div>
        </div>

        <div className="flex h-2 items-center gap-2 pl-0 pr-[155px] py-0 relative self-stretch w-full bg-neutralgray-20 rounded-[64px] overflow-hidden">
          <div
            className="relative flex-1 self-stretch grow bg-blueblue-70 rounded-[64px] transition-all duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
          />
        </div>
      </div>
    </div>
  );
};

VotingProgressBar.propTypes = {
  percentage: PropTypes.number,
  text: PropTypes.string,
  label: PropTypes.string,
};
