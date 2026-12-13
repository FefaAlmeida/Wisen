"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import HeroBackground from "./heroBackground";
import motion from "./landingMotion.module.css";
import { LandingNavbar } from "./landingNavbar";
import { LandingOpening } from "./landingOpening";

function scrollProgress(value) {
  const progress = Math.max(0, Math.min(1, value));
  return progress * progress * (3 - 2 * progress);
}

export function HeroLanding() {
  const headerRef = useRef(null);
  const heroRef = useRef(null);
  const [openingPlaying, setOpeningPlaying] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    const hero = heroRef.current;
    let frame = 0;

    const update = () => {
      frame = 0;
      const heroBounds = hero.getBoundingClientRect();
      const headerBounds = header.getBoundingClientRect();
      const reveal = scrollProgress(window.scrollY / (heroBounds.height * 0.35));
      const distanceToHeroEnd = heroBounds.bottom - headerBounds.bottom;
      const darken = scrollProgress(1 - distanceToHeroEnd / headerBounds.height);

      header.style.setProperty("--nav-reveal", reveal.toFixed(4));
      header.style.setProperty("--nav-darken", darken.toFixed(4));
    };
    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(hero);
    observer.observe(header);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    update();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  return (
    <section
      ref={heroRef}
      id="inicio"
      data-opening-playing={openingPlaying ? "" : undefined}
      className={`${motion.hero} relative w-full overflow-x-clip bg-wisen-landing`}
    >
      <LandingOpening onPlay={setOpeningPlaying} />

      <HeroBackground />

      <LandingNavbar headerRef={headerRef} />

      <div className="relative z-10 flex min-h-svh items-center px-[clamp(1.5rem,7vw,8rem)] pt-36 pb-24 lg:min-h-[max(760px,100svh)] lg:pt-44 lg:pb-24">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-start gap-6 sm:gap-8">
          <h1 className="font-(family-name:--landing-display-font) text-[clamp(2.625rem,11.75vw,5.25rem)] leading-[0.92] tracking-[-0.025em] text-[#f8f2e5] sm:text-[clamp(4.75rem,8.1vw,8rem)]">
            <span className={`${motion.heroLine} block`}>Entenda o mundo.</span>
            <span className={`${motion.heroLine} block`}>
              Construa o <em className="text-[#f3dfac]">seu.</em>
            </span>
          </h1>

          <div className="flex max-w-[30rem] flex-col items-start gap-7">
            <p
              className={`${motion.heroDescription} text-base leading-relaxed text-[#d5d8e1] sm:text-lg`}
            >
              Notícias explicadas. Ideias conectadas.
              <br />
              Conhecimento que fica.
            </p>

            <a
              href="#sobre"
              className={`${motion.heroAction} group inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full border border-[#f3dfac]/55 bg-[#060a14]/60 px-4 py-2 text-sm font-medium text-[#f8f2e5] transition-colors hover:border-[#f3dfac] hover:bg-[#181b22] active:bg-[#24262c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f3dfac]`}
            >
              <span>Veja como funciona</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 text-[#f3dfac] motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1"
              />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
