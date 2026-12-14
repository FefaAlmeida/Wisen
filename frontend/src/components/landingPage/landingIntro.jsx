"use client";

import { useState } from "react";
import { HeroLanding } from "./heroLanding";
import { LandingPlanet } from "./landingPlanet";

export function LandingIntro({ children }) {
  const [openingPlaying, setOpeningPlaying] = useState(false);
  const [openingFinished, setOpeningFinished] = useState(false);

  return (
    <>
      <HeroLanding
        openingPlaying={openingPlaying}
        onOpeningPlay={setOpeningPlaying}
        onOpeningFinish={setOpeningFinished}
      />
      <div className="mx-auto grid w-full max-w-[1360px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-2 lg:px-10 xl:px-12">
        {children}
        <LandingPlanet openingPlaying={openingPlaying} openingFinished={openingFinished} />
      </div>
    </>
  );
}
