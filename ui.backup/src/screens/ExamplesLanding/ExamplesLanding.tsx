import React from "react";
import { Card } from "../../components/Card";
import { ProgressBarType } from "../../components/ProgressBarType";
import { TextContentTitle } from "../../components/TextContentTitle";
import { ThumbsDown } from "../../icons/ThumbsDown";
import { ThumbsUp } from "../../icons/ThumbsUp";

export const ExamplesLanding = (): JSX.Element => {
  return (
    <div
      className="bg-white grid justify-items-center [align-items:start] w-screen"
      data-model-id="1:1356"
    >
      <div className="bg-color-background-default-default overflow-hidden w-[1146px] h-[1200px] relative">
        <img
          className="absolute w-[1144px] h-[502px] top-0 left-0 aspect-[2.28] object-cover"
          alt="Pizza stock image"
          src="/img/pizza-stock-image-1.png"
        />

        <div className="flex flex-col w-[1146px] h-[200px] items-center justify-center gap-[var(--size-space-800)] pt-[var(--size-space-4000)] pr-[var(--size-space-600)] pb-[var(--size-space-4000)] pl-[var(--size-space-600)] absolute top-[526px] -left-px bg-[url(/img/platform-desktop.png)] bg-cover bg-[50%_50%] bg-color-background-default-default">
          <TextContentTitle
            align="center"
            className="!mt-[-126.00px] !mb-[-126.00px] !flex-[0_0_auto]"
            divClassName="!text-color-text-utilities-text-on-overlay"
            divClassNameOverride="!text-color-text-utilities-text-on-overlay"
            subtitle="Total votes: 87"
            title="Pizza Poll"
          />
        </div>

        <div className="absolute w-[1146px] h-[390px] top-[726px] left-0 bg-[url(/img/rectangle-1.png)] bg-[100%_100%]">
          <div className="absolute w-[526px] h-[211px] top-[90px] left-[29px] rounded-[10px]">
            <Card
              assetType="icon"
              body=""
              className="!h-[211px] !rounded-[10px] !shadow-[0px_4px_4px_#00000040] !absolute !left-0 !w-[526px] !top-0"
              direction="horizontal"
              heading="Yes"
              icon={<ThumbsUp className="!relative !w-8 !h-8" />}
              text="Vote"
              variant="stroke"
            />
            <ProgressBarType
              className="!absolute !left-[188px] !w-[304px] !top-[72px]"
              text="70%"
              text1="Votes"
            />
          </div>

          <div className="absolute w-[531px] h-[211px] top-[90px] left-[572px] rounded-[10px]">
            <Card
              assetType="icon"
              body=""
              className="!border-[#d9d9d9] !h-[211px] !rounded-[10px] !shadow-[0px_4px_4px_#00000040] !absolute !left-0 !w-[531px] !top-0"
              direction="horizontal"
              heading="No"
              icon={<ThumbsDown className="!relative !w-8 !h-8" />}
              text="Vote"
              variant="stroke"
            />
            <ProgressBarType
              className="!absolute !left-[184px] !w-[308px] !top-[78px]"
              text="30%"
              text1="Votes"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
