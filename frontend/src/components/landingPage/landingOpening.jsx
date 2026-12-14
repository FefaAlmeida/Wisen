import { useEffect, useId, useRef } from "react";
import { preload } from "react-dom";
import styles from "./landingOpening.module.css";

const logo = "/abertura-wisen/logo-wisen.webp";
const wTiming = { delay: 0, duration: 502 };

// Each pen path reveals the original artwork inside its letter's silhouette.
const logoStrokes = [
  {
    name: "w-left",
    outline:
      "M16 65H85C72 69 66 75 69 85L111.5 191 133.5 152V163.5L97.5 232H96L76.5 174.5 41 89.5C34 76 27 70 16 67Z",
    path: "M23 65H66L55 81L101 218L128 155",
    width: 43,
    ...wTiming,
  },
  {
    name: "w-right",
    outline:
      "M210 65H284V67C269 69 257 80 252.5 92 242 120 235 145 234.5 157V232.5H222.5L196.5 193.5C198 174 193 161 193 152L228 199.5V84C228 75 220 69 210 66.5Z",
    path: "M278 65H231L244 86L239 154L228 218L196 171",
    width: 43,
    ...wTiming,
  },
  {
    name: "i-top",
    outline:
      "M126.5 69H174.5L173.5 71C165 72 161 74 161 79L160.5 128.5 139.5 119.5 139 78C138 74 133 72 126.5 71Z",
    path: "M150 67L150 125",
    width: 52,
    delay: 572,
    duration: 163,
  },
  {
    name: "i-base",
    outline:
      "M139.5 152.5L160.5 163.5 161 221.5C162 227 170 230 177.5 231V233.5L121.5 232.5 122.5 230.5C131 230 139 226 139 220Z",
    path: "M150 154L150 233",
    width: 58,
    delay: 726,
    duration: 180,
  },
  {
    name: "curve",
    outline:
      "M129.5 79L130.5 80.5C119 85 114 97 116 104 119 117 145 124 160.5 133 175 141 188 155 192 169.5 200 194 189 217 165 226 177 216 185 205 183.5 189 181 166 139 151 116 135 99 123 95 108 107 93 113 86 121 82 129.5 79Z",
    path: "M131 79C114 90 96 104 115 122C133 141 179 146 187 181C195 205 179 219 165 227",
    width: 28,
    delay: 871,
    duration: 317,
  },
  {
    name: "dot",
    outline: "M150 32.5A14.5 14.5 0 1 1 150 61.5 14.5 14.5 0 1 1 150 32.5Z",
    path: "M150 33L150 60",
    width: 31,
    delay: 1201,
    duration: 119,
  },
];

function OpeningLogo() {
  const artwork = useId();

  return (
    <div className={styles.logo} data-opening-logo aria-hidden="true">
      <svg viewBox="0 0 300 274.16" className={styles.monogram} aria-hidden="true">
        <defs>
          <image id={artwork} href={logo} width="300" height="274.16" />
          {logoStrokes.map(({ name, outline }) => (
            <clipPath key={name} id={`${artwork}-${name}-clip`}>
              <path d={outline} />
            </clipPath>
          ))}
          {logoStrokes.map(({ name, path, width, delay, duration }) => (
            <mask
              key={name}
              id={`${artwork}-${name}-ink`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="300"
              height="274.16"
            >
              <path
                className={styles.pen}
                data-logo-stroke={name}
                d={path}
                pathLength="1"
                strokeWidth={width}
                style={{ "--pen-delay": `${delay}ms`, "--pen-duration": `${duration}ms` }}
              />
            </mask>
          ))}
        </defs>
        {logoStrokes.map(({ name }) => (
          <use
            key={name}
            href={`#${artwork}`}
            clipPath={`url(#${artwork}-${name}-clip)`}
            mask={`url(#${artwork}-${name}-ink)`}
          />
        ))}
      </svg>
    </div>
  );
}

export function LandingOpening({ onPlay, onFinish }) {
  const opening = useRef(null);

  preload(logo, { as: "image", fetchPriority: "high" });

  useEffect(() => {
    const element = opening.current;
    const controller = new AbortController();
    const { signal } = controller;
    const reloading = performance.getEntriesByType("navigation")[0]?.type === "reload";
    let logoReady = false;

    const startWhenVisible = () => {
      if (
        signal.aborted ||
        !logoReady ||
        document.hidden ||
        (!reloading && window.scrollY >= window.innerHeight * 0.4)
      ) {
        return;
      }

      controller.abort();
      clearTimeout(artworkTimeout);
      onPlay(true);
    };

    const artworkTimeout = window.setTimeout(() => {
      if (!logoReady) controller.abort();
    }, 2700);

    document.addEventListener("visibilitychange", startWhenVisible, { signal });
    window.addEventListener("scroll", startWhenVisible, { passive: true, signal });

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
    };
  }, [onPlay]);

  return (
    <>
      <div
        ref={opening}
        className={styles.opening}
        data-landing-opening
        aria-hidden="true"
        onAnimationEnd={() => onFinish(true)}
      />
      <OpeningLogo />
    </>
  );
}
