"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { createEarthRenderer, earthMap, earthSize } from "./earthRenderer";
import styles from "./landingPlanet.module.css";

const openingHold = 1650;
const travelDuration = 800;
const openingSpeed = 5;

async function loadEarth(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return null;

  // NASA Earth Observatory Blue Marble surface and cloud imagery.
  const image = new window.Image();
  image.src = earthMap;
  await image.decode();
  return createEarthRenderer(context, image);
}

export function LandingPlanet({ openingPlaying, openingFinished }) {
  const visual = useRef(null);
  const planet = useRef(null);
  const globe = useRef(null);
  const renderer = useRef(null);
  const elapsed = useRef(0);
  const [visible, setVisible] = useState(false);
  const [landed, setLanded] = useState(false);
  const active = visible || (openingPlaying && !landed);

  preload(earthMap, { as: "image" });

  useLayoutEffect(() => {
    if (!openingPlaying) return;

    const element = planet.current;
    let flight;
    element.dataset.earthCentered = "";

    const timer = window.setTimeout(() => {
      const start = element.getBoundingClientRect();
      delete element.dataset.earthCentered;

      // Move the same element back into its layout slot so it follows the page during the flight.
      const end = element.getBoundingClientRect();
      const x = start.left + (start.width - end.width) / 2 - end.left;
      const y = start.top + (start.height - end.height) / 2 - end.top;
      element.dataset.earthTraveling = "";
      flight = element.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${start.width / end.width})` },
          { transform: "none" },
        ],
        { duration: travelDuration, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
      );
      flight.onfinish = () => {
        delete element.dataset.earthTraveling;
        setLanded(true);
      };
    }, openingHold);

    return () => {
      window.clearTimeout(timer);
      flight?.cancel();
      delete element.dataset.earthCentered;
      delete element.dataset.earthTraveling;
    };
  }, [openingPlaying]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.12,
    });
    observer.observe(visual.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return;

    const element = planet.current;
    let disposed = false;
    let animation;
    let lastFrame;
    let render;
    let speed = element.hasAttribute("data-earth-centered") ? openingSpeed : 1;

    function tick(time) {
      if (lastFrame === undefined || time - lastFrame >= 30) {
        const delta = lastFrame === undefined ? 0 : Math.min(time - lastFrame, 64);
        const target = element.hasAttribute("data-earth-centered") ? openingSpeed : 1;
        speed += (target - speed) * (1 - Math.exp(-delta / 200));
        elapsed.current += delta * speed;
        render(elapsed.current);
        lastFrame = time;
      }
      animation = requestAnimationFrame(tick);
    }

    renderer.current ??= loadEarth(globe.current).catch(() => null);
    renderer.current.then((draw) => {
      if (disposed || !draw) return;
      render = draw;
      render(elapsed.current);
      element.dataset.earthReady = "";
      animation = requestAnimationFrame(tick);
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(animation);
    };
  }, [active]);

  return (
    <div className={styles.bridge}>
      <div
        ref={visual}
        className={styles.visual}
        role="img"
        aria-label="Terra vista do espaço com linhas amarelas ligando cidades em vários continentes"
      >
        <div
          ref={planet}
          className={styles.planet}
          data-landing-planet
          data-earth-overlay={openingPlaying && !openingFinished ? "" : undefined}
        >
          <canvas ref={globe} className={styles.globe} width={earthSize} height={earthSize} />
        </div>
      </div>
    </div>
  );
}
