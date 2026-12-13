"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { refreshAppearance } from "@/lib/theme";

export function AppearanceRoute() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (pathname) refreshAppearance();
  }, [pathname]);
  return null;
}
