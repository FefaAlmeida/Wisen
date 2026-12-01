"use client";

import { useEffect, useState } from "react";
import { requisitar } from "@/services/api";

export function useProOffer(knownOffer) {
  const [publicOffer, setPublicOffer] = useState(null);
  const [clock, setClock] = useState(null);
  const offer = knownOffer === undefined ? publicOffer : knownOffer;

  useEffect(() => {
    if (knownOffer !== undefined) return;
    const controller = new AbortController();
    requisitar("/billing/offer", { signal: controller.signal })
      .then(({ offer }) => {
        if (!controller.signal.aborted) setPublicOffer(offer);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [knownOffer]);

  useEffect(() => {
    if (!offer) return;
    const initialMs = Date.parse(offer.endsAt) - Date.parse(offer.serverNow);
    const receivedAt = performance.now();
    function tick() {
      const seconds = Math.max(0, Math.ceil((initialMs - (performance.now() - receivedAt)) / 1000));
      setClock({ offer, seconds });
      if (seconds === 0) clearInterval(timer);
    }
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [offer]);

  return clock?.offer === offer && clock?.seconds > 0 ? { ...offer, seconds: clock.seconds } : null;
}
