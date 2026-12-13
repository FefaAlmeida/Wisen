"use client";

import { useLayoutEffect, useRef } from "react";
import styles from "./apresentacaoLanding.module.css";

const passages = [
  { text: "O Wisen " },
  { text: "conecta notícias", Tag: "em", className: styles.circle },
  { text: " aos conceitos que ajudam você a " },
  { text: "entender o mundo.", className: styles.underline },
  { text: " " },
  { text: "Suas dúvidas e revisões guiam as próximas explicações.", className: "text-[#c0c7d4]" },
];
const fullText = passages.map(({ text }) => text).join("");
const characterCount = Array.from(fullText).length;

export function ApresentacaoLanding() {
  const paragraphRef = useRef(null);

  useLayoutEffect(() => {
    const paragraph = paragraphRef.current;
    const characters = paragraph.querySelectorAll("[data-typing-character]");
    let timer;
    let hasStarted = false;
    let visibleCharacters = 0;
    let cursor;

    function revealText() {
      paragraph.style.setProperty("--visible-characters", visibleCharacters);
      if (visibleCharacters === 0) paragraph.dataset.typing = "pending";
      if (visibleCharacters === characterCount) paragraph.dataset.typing = "complete";
      cursor?.removeAttribute("data-typing-cursor");
      cursor =
        visibleCharacters < characterCount ? characters[Math.max(0, visibleCharacters - 1)] : null;
      cursor?.setAttribute("data-typing-cursor", visibleCharacters === 0 ? "start" : "end");
    }

    function updateOnScroll() {
      const { top, bottom } = paragraph.getBoundingClientRect();
      const viewportHeight = window.innerHeight;

      if (top >= viewportHeight && hasStarted) {
        window.clearInterval(timer);
        hasStarted = false;
        visibleCharacters = 0;
        revealText();
      }

      if (hasStarted || top > viewportHeight * 0.72 || bottom <= 0) return;

      hasStarted = true;
      timer = window.setInterval(() => {
        visibleCharacters++;
        revealText();
        if (visibleCharacters === characterCount) window.clearInterval(timer);
      }, 10);
    }

    revealText();
    window.addEventListener("scroll", updateOnScroll, { passive: true });
    updateOnScroll();

    return () => {
      window.removeEventListener("scroll", updateOnScroll);
      window.clearInterval(timer);
      cursor?.removeAttribute("data-typing-cursor");
      delete paragraph.dataset.typing;
      paragraph.style.setProperty("--visible-characters", characterCount);
    };
  }, []);

  let characterIndex = 0;

  return (
    <section
      aria-label="Sobre nós"
      className="scroll-mt-24 text-center text-[#f8f2e5] lg:col-start-2 lg:row-start-1 lg:text-left"
    >
      <p
        ref={paragraphRef}
        style={{ "--visible-characters": characterCount }}
        className="mx-auto max-w-[15em] font-(family-name:--landing-display-font) text-[clamp(2rem,5.7vw,4.25rem)] leading-[1.02] font-normal tracking-[-0.025em] text-balance lg:mx-0 lg:max-w-none lg:text-[clamp(2.75rem,4.1vw,4.25rem)] lg:text-wrap"
      >
        <span className="sr-only select-none">{fullText}</span>
        <span aria-hidden="true">
          {passages.map(({ text, Tag = "span", className }) => {
            const characters = Array.from(text, (character) => {
              const index = characterIndex++;

              return (
                <span
                  key={index}
                  className={styles.character}
                  style={{ "--character-index": index }}
                  data-typing-character=""
                >
                  {character}
                </span>
              );
            });

            return (
              <Tag key={text} className={className}>
                {characters}
              </Tag>
            );
          })}
        </span>
      </p>
    </section>
  );
}
