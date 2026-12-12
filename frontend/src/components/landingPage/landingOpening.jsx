import { useEffect, useId, useRef } from "react";
import { preload } from "react-dom";
import styles from "./landingOpening.module.css";

const logo = "/abertura-wisen/logo-wisen.webp";
const earthClip = "/abertura-wisen/terra-3d";

// Outlines follow the separate shapes in the official monogram.
const logoParts = [
  {
    name: "w-left",
    d: "M16 65H85C72 69 66 75 69 85L111.5 191 133.5 152V163.5L97.5 232H96L76.5 174.5 41 89.5C34 76 27 70 16 67Z",
    delay: 0,
    duration: 420,
  },
  {
    name: "w-right",
    d: "M210 65H284V67C269 69 257 80 252.5 92 242 120 235 145 234.5 157V232.5H222.5L196.5 193.5C198 174 193 161 193 152L228 199.5V84C228 75 220 69 210 66.5Z",
    delay: 520,
    duration: 370,
  },
  {
    name: "i-top",
    d: "M126.5 69H174.5L173.5 71C165 72 161 74 161 79L160.5 128.5 139.5 119.5 139 78C138 74 133 72 126.5 71Z",
    delay: 990,
    duration: 230,
    gold: true,
  },
  {
    name: "i-base",
    d: "M139.5 152.5L160.5 163.5 161 221.5C162 227 170 230 177.5 231V233.5L121.5 232.5 122.5 230.5C131 230 139 226 139 220Z",
    delay: 1320,
    duration: 220,
    gold: true,
  },
  {
    name: "curve",
    d: "M129.5 79L130.5 80.5C119 85 114 97 116 104 119 117 145 124 160.5 133 175 141 188 155 192 169.5 200 194 189 217 165 226 177 216 185 205 183.5 189 181 166 139 151 116 135 99 123 95 108 107 93 113 86 121 82 129.5 79Z",
    delay: 1640,
    duration: 440,
  },
  {
    name: "dot",
    d: "M150 32.5A14.5 14.5 0 1 1 150 61.5 14.5 14.5 0 1 1 150 32.5Z",
    delay: 2180,
    duration: 180,
    gold: true,
  },
];

function OpeningLogo() {
  const artwork = useId();

  return (
    <div className={styles.logo} data-opening-logo>
      <svg viewBox="0 0 300 274.16" className={styles.monogram} aria-hidden="true">
        <defs>
          <image id={artwork} href={logo} width="300" height="274.16" />
          {logoParts.map(({ name, d }) => (
            <mask
              key={name}
              id={`${artwork}-${name}`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="300"
              height="274.16"
            >
              <path d={d} fill="white" stroke="white" strokeWidth="2.6" strokeLinejoin="round" />
            </mask>
          ))}
        </defs>
        {logoParts.map(({ name, d, delay, duration, gold }) => (
          <g
            key={name}
            data-logo-part={name}
            style={{ "--ink-delay": `${delay}ms`, "--ink-duration": `${duration}ms` }}
            color={gold ? "#eaca75" : "#eceff7"}
          >
            <use
              href={`#${artwork}`}
              mask={`url(#${artwork}-${name})`}
              className={styles.inkFill}
            />
            <path d={d} pathLength="1" className={styles.inkTrace} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function LandingOpening({ onPlay }) {
  const opening = useRef(null);
  const globe = useRef(null);

  preload(logo, { as: "image", fetchPriority: "high" });

  useEffect(() => {
    const element = opening.current;
    const video = globe.current;
    const controller = new AbortController();
    const { signal } = controller;
    const reloading = performance.getEntriesByType("navigation")[0]?.type === "reload";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let unavailable = false;
    let starting = false;
    let logoReady = false;

    if (still) element.dataset.planetStill = "";

    const finish = (showPlanet) => {
      controller.abort();
      clearTimeout(artworkTimeout);
      if (!showPlanet) element.dataset.planetUnavailable = "";
      onPlay(true);
    };

    const startWhenVisible = () => {
      if (
        signal.aborted ||
        !logoReady ||
        document.hidden ||
        (!reloading && window.scrollY >= window.innerHeight * 0.4)
      ) {
        return;
      }

      if (still || unavailable) {
        finish(still);
        return;
      }
      if (starting || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) return;
      starting = true;
      video.play().then(() => {
        if (signal.aborted) {
          video.pause();
          return;
        }
        finish(true);
      }, skipPlanet);
    };

    function skipPlanet() {
      if (signal.aborted) return;
      unavailable = true;
      startWhenVisible();
    }
    const artworkTimeout = window.setTimeout(() => {
      if (logoReady) skipPlanet();
      else controller.abort();
    }, 2700);

    document.addEventListener("visibilitychange", startWhenVisible, { signal });
    window.addEventListener("scroll", startWhenVisible, { passive: true, signal });
    video.addEventListener("canplaythrough", startWhenVisible, { signal });
    video.addEventListener("error", skipPlanet, { signal });
    if (!still) {
      video.muted = true;
      video.preload = "auto";
      video.load();
    }
    startWhenVisible();

    const logoImage = new window.Image();
    logoImage.src = logo;
    logoImage.decode().then(
      () => {
        if (signal.aborted) return;
        logoReady = true;
        element.dataset.logoReady = "";
        startWhenVisible();
      },
      () => {},
    );

    return () => {
      controller.abort();
      clearTimeout(artworkTimeout);
      video.pause();
    };
  }, [onPlay]);

  return (
    <div ref={opening} className={styles.opening} data-landing-opening aria-hidden="true">
      <div className={styles.planet} data-opening-planet>
        <video ref={globe} className={styles.globe} preload="none" muted playsInline>
          <source src={`${earthClip}.mp4`} type="video/mp4" />
          <source src={`${earthClip}.webm`} type="video/webm" />
        </video>
      </div>
      <OpeningLogo />
    </div>
  );
}
