"use client";

import { Play } from "lucide-react";
import { Bricolage_Grotesque } from "next/font/google";
import { useEffect, useRef, useState } from "react";
import HeroBackground from "./heroBackground";
import motion from "./landingMotion.module.css";
import { LandingNavbar } from "./landingNavbar";
import { LandingOpening } from "./landingOpening";

const heroFont = Bricolage_Grotesque({
  weight: "800",
  subsets: ["latin"],
});

function scrollProgress(value) {
  const progress = Math.max(0, Math.min(1, value));
  return progress * progress * (3 - 2 * progress);
}

export function HeroLanding() {
  const headerRef = useRef(null);
  const heroRef = useRef(null);
  const fadeRef = useRef(null);
  const [openingPlaying, setOpeningPlaying] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    const hero = heroRef.current;
    const fade = fadeRef.current;
    let frame = 0;

    const update = () => {
      frame = 0;
      const fadeBounds = fade.getBoundingClientRect();
      const scrollY = window.scrollY;
      const heroHeight = hero.offsetHeight;
      const fadeEnd = Math.max(56, heroHeight - window.innerHeight);
      const fadeStart = Math.min(32, fadeEnd * 0.35);
      const fadeOpacity = scrollProgress((scrollY - fadeStart) / (fadeEnd - fadeStart));
      const reveal = scrollProgress(scrollY / (heroHeight * 0.35));
      const darken = scrollProgress(
        (header.offsetHeight - fadeBounds.top) / (fadeBounds.height * 0.5),
      );

      header.style.setProperty("--nav-reveal", reveal.toFixed(4));
      header.style.setProperty("--nav-darken", darken.toFixed(4));
      fade.style.setProperty("--hero-fade-opacity", fadeOpacity.toFixed(4));
    };
    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(hero);
    observer.observe(header);
    observer.observe(fade);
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
      className={`${motion.hero} relative min-h-[112svh] w-full overflow-x-clip bg-[#080E21]`}
    >
      <LandingOpening onPlay={setOpeningPlaying} />
      <HeroBackground />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-[#080E21]/50"
      />
      <div
        ref={fadeRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[clamp(6rem,18svh,9rem)] bg-[linear-gradient(to_bottom,#EEF5FB00,#EEF5FB18_20%,#EEF5FB58_40%,#EEF5FBA7_60%,#EEF5FBE7_80%,#EEF5FB)] opacity-[var(--hero-fade-opacity,0)] sm:h-[clamp(9rem,20svh,14rem)]"
      />

      <LandingNavbar headerRef={headerRef} />

      <div className="relative z-10 flex min-h-svh items-center px-4 py-36 sm:px-6 sm:py-40 lg:min-h-[max(760px,100svh)] lg:px-8 xl:px-12">
        <div className="mx-auto flex w-full max-w-[920px] flex-col items-center gap-6 text-center">
          <div className="min-w-0">
            <h1
              className={`${heroFont.className} text-[clamp(2rem,10.5vw,3.75rem)] leading-[1.02] tracking-[-0.035em] text-white sm:text-[clamp(3.75rem,7.5vw,6rem)]`}
            >
              <span className="block">Entenda o mundo.</span>
              <span className="block">
                Construa o <span className="text-[#E8E191]">seu.</span>
              </span>
            </h1>
          </div>

          <div className="flex w-full max-w-[480px] flex-col items-center gap-7">
            <p className="text-base leading-[1.75] text-[#BBC5D8] sm:text-lg">
              Notícias explicadas. Ideias conectadas.
              <br />
              Conhecimento que fica.
            </p>

            <div className="flex w-full flex-col items-center gap-5">
              <a
                href="#sobre"
                className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#E8E191] px-6 py-3 text-sm font-semibold text-[#101A40] shadow-[0_8px_24px_rgba(232,225,145,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-wisen-hover hover:shadow-[0_10px_28px_rgba(232,225,145,0.28)] active:translate-y-0 active:bg-[#D8CB72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E8E191]"
              >
                <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
                <span>Veja como funciona</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
