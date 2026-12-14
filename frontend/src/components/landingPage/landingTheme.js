import localFont from "next/font/local";

const displayFont = localFont({
  src: [
    {
      path: "./fonts/instrument-serif-regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/instrument-serif-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  adjustFontFallback: "Times New Roman",
  variable: "--landing-display-font",
});

export const landingClassName = `${displayFont.variable} dark relative isolate min-h-screen overflow-x-clip bg-wisen-landing font-sans text-foreground [--wisen-landing:#080e19] selection:bg-wisen-selecao selection:text-[#101A40]`;
