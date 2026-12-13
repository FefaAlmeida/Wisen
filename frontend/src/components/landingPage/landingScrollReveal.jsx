"use client";

import { useLayoutEffect, useRef } from "react";
import styles from "./landingMotion.module.css";

export function LandingScrollReveal({ className, children }) {
  const landingRef = useRef(null);

  useLayoutEffect(() => {
    if (typeof IntersectionObserver !== "function") return;

    const items = landingRef.current.querySelectorAll("[data-scroll-reveal]");
    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (isIntersecting && target.dataset.revealState !== "visible") {
            target.dataset.revealState = "visible";
          }
        }
      },
      { rootMargin: "0px 0px -56px 0px" },
    );
    const resetObserver = new IntersectionObserver((entries) => {
      for (const { isIntersecting, boundingClientRect, target } of entries) {
        if (!isIntersecting && boundingClientRect.top >= window.innerHeight) {
          target.dataset.revealState = "pending";
        }
      }
    });

    for (const item of items) {
      revealObserver.observe(item);
      resetObserver.observe(item);
    }

    return () => {
      revealObserver.disconnect();
      resetObserver.disconnect();
      for (const item of items) delete item.dataset.revealState;
    };
  }, []);

  return (
    <div ref={landingRef} className={`${className} ${styles.scrollReveal}`}>
      {children}
    </div>
  );
}
