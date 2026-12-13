"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { createEarthRenderer, earthMap, earthSize } from "./earthRenderer";
import styles from "./landingPlanet.module.css";

export function LandingPlanet() {
  const visual = useRef(null);
  const globe = useRef(null);

  useEffect(() => {
    const element = visual.current;
    const context = globe.current.getContext("2d");
    if (!context) {
      element.dataset.earthFallback = "";
      return;
    }

    let visible = false;
    let disposed = false;
    let loading = false;
    let render;
    let animation;
    let elapsed = 0;
    let lastFrame;

    function tick(time) {
      if (lastFrame === undefined || time - lastFrame >= 30) {
        if (lastFrame !== undefined) elapsed += Math.min(time - lastFrame, 64);
        render(elapsed);
        lastFrame = time;
      }
      animation = requestAnimationFrame(tick);
    }

    async function updateAnimation() {
      if (!visible) {
        cancelAnimationFrame(animation);
        animation = undefined;
        lastFrame = undefined;
        return;
      }
      if (animation !== undefined || loading) return;

      if (!render) {
        loading = true;
        try {
          // NASA Earth Observatory Blue Marble surface and cloud imagery.
          const image = new window.Image();
          image.src = earthMap;
          await image.decode();
          if (disposed) return;
          render = createEarthRenderer(context, image);
        } catch {
          if (!disposed) element.dataset.earthFallback = "";
          return;
        } finally {
          loading = false;
        }
      }
      if (!visible) return;
      delete element.dataset.earthFallback;
      render(elapsed);
      element.dataset.earthReady = "";
      animation = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        updateAnimation();
      },
      { threshold: 0.12 },
    );

    observer.observe(element);
    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(animation);
    };
  }, []);

  return (
    <div className={styles.bridge}>
      <div
        ref={visual}
        className={styles.visual}
        role="img"
        aria-label="Terra vista do espaço, com linhas amarelas conectando o Brasil e a África."
      >
        <Image
          className={styles.fallback}
          src="/landing-terra-wisen.webp"
          alt=""
          width={1280}
          height={830}
          unoptimized
        />
        <canvas ref={globe} className={styles.globe} width={earthSize} height={earthSize} />
      </div>
    </div>
  );
}
