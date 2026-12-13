"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { publicDemoHome } from "@/lib/public-demo";
import motion from "./landingMotion.module.css";

const desktopWidth = 1280;

export function DemoConnection() {
  const connection = useRef(null);

  useEffect(() => {
    const element = connection.current;
    const visibleRatio = 0.6;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < visibleRatio) return;
        element.setAttribute("data-visible", "");
        observer.disconnect();
      },
      { threshold: visibleRatio, rootMargin: "-88px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={connection}
      className={`${motion.connection} grid grid-cols-[minmax(0,1.65fr)_clamp(1.25rem,4vw,3rem)_minmax(0,1fr)] items-center text-left`}
    >
      <dl
        className={`${motion.news} rounded-xl border border-wisen-borda bg-card px-3 py-2.5 sm:px-4`}
      >
        <dt className="text-xs text-muted-foreground">Notícia</dt>
        <dd className="mt-1 text-sm leading-snug font-medium text-card-foreground">
          Como a inflação muda o orçamento das famílias
        </dd>
      </dl>
      <span aria-hidden="true" className={motion.link} />
      <dl
        className={`${motion.concept} rounded-xl border border-wisen-borda bg-card px-3 py-2.5 sm:px-4`}
      >
        <dt className="text-xs text-muted-foreground">Conceito ligado</dt>
        <dd className="mt-1 text-sm leading-snug font-semibold text-card-foreground">Inflação</dd>
      </dl>
    </div>
  );
}

export function DemoLanding() {
  const frame = useRef(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = frame.current;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const desktop = width >= 500;
  const scale = desktop ? width / desktopWidth : 1;
  const height = desktop ? 768 : 560;

  return (
    <div className="flex flex-col gap-3">
      <DemoConnection />
      <div
        ref={frame}
        className="relative h-[560px] overflow-hidden rounded-[17px] border border-wisen-borda bg-wisen-superficie @min-[500px]:h-auto @min-[500px]:aspect-[5/3]"
      >
        <iframe
          src={publicDemoHome}
          title="Demonstração interativa do Wisen"
          loading="lazy"
          allow="clipboard-write"
          className="absolute top-0 left-0 origin-top-left border-0"
          style={{
            width: desktop ? desktopWidth : "100%",
            height,
            transform: `scale(${scale})`,
          }}
        />
      </div>
    </div>
  );
}
