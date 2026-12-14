import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { AppearanceRoute } from "@/components/app/appearanceRoute";
import { WisenLogoFilters } from "@/components/app/wisenLogo";
import { ToastProvider } from "@/components/ui/toast";
import { initializeTheme } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  fallback: ["Arial", "Helvetica", "sans-serif"],
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  fallback: ["monospace"],
  subsets: ["latin"],
});

const instrumentSerif = localFont({
  src: [
    {
      path: "../components/landingPage/fonts/instrument-serif-regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../components/landingPage/fonts/instrument-serif-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  adjustFontFallback: "Times New Roman",
  preload: false,
  variable: "--font-instrument-serif",
});

export const metadata = {
  title: "Wisen — Conhecimento em contexto",
  description: "Aprenda com acontecimentos e acompanhe seu conhecimento.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Apply the saved appearance before the first render. The script is static. */}
        <script>{initializeTheme}</script>
      </head>
      <body className="min-h-full flex flex-col">
        <AppearanceRoute />
        <WisenLogoFilters />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
