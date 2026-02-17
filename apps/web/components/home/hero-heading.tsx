export function HeroHeading() {
  return (
    <div className="flex flex-col items-center justify-center text-center px-2 gap-4">
      <h1 className="text-6xl lg:text-7xl font-bold leading-[95%]">
        Idea to Full Stack Apps
        <br />
        in <span className="italic font-tangerine text-8xl lg:text-[130px] leading-[60%]">minutes..</span>
      </h1>
      <p className="text-base sm:text-lg md:text-xl">
        Describe what you want FlexApp builds it.
      </p>
    </div>
  );
}
