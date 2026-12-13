"use client";

import { Dialog } from "@base-ui/react/dialog";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { ZuzuChat, zuzuPortrait } from "./zuzuChat";

const arrowMovement = new Map([
  ["ArrowLeft", [-16, 0]],
  ["ArrowRight", [16, 0]],
  ["ArrowUp", [0, -16]],
  ["ArrowDown", [0, 16]],
]);

function limitPosition(x, y, button) {
  return {
    x: Math.max(0, Math.min(x, document.documentElement.clientWidth - button.offsetWidth)),
    y: Math.max(0, Math.min(y, document.documentElement.clientHeight - button.offsetHeight)),
  };
}

function ZuzuLauncher({ storageKey, portrait, onOpen, chat = false }) {
  const anchorRef = useRef(null);
  const gesture = useRef(null);
  const suppressClick = useRef(false);
  const [anchorPosition, setAnchorPosition] = useState(null);
  const [savedPosition, setSavedPosition] = useState(null);
  const [dragPosition, setDragPosition] = useState(null);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    function measure() {
      const { left, top } = anchor.getBoundingClientRect();
      setAnchorPosition({ x: left, y: top });
    }

    measure();
    window.addEventListener("resize", measure);
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) setSavedPosition(saved);
    } catch {
      // The launcher can still move if browser storage is unavailable.
    }
    return () => window.removeEventListener("resize", measure);
  }, [storageKey]);

  function savePosition(position) {
    setSavedPosition(position);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(position));
    } catch {
      // Keep the chosen position for this visit.
    }
  }

  function startDrag(event) {
    if (event.button !== 0 || gesture.current) return;
    const button = event.currentTarget;
    const { left, top } = button.getBoundingClientRect();
    suppressClick.current = false;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left, top };
    button.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!suppressClick.current && Math.hypot(dx, dy) < 5) return;
    suppressClick.current = true;
    setDragPosition(limitPosition(start.left + dx, start.top + dy, event.currentTarget));
  }

  function endDrag(event) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    setDragPosition(null);
    if (event.type === "pointerup" && suppressClick.current) {
      savePosition(
        limitPosition(
          start.left + event.clientX - start.x,
          start.top + event.clientY - start.y,
          event.currentTarget,
        ),
      );
    } else if (event.type === "pointerup" && event.pointerType === "touch") {
      suppressClick.current = true;
      onOpen();
    }
  }

  function moveWithKeyboard(event) {
    const movement = arrowMovement.get(event.key);
    if (!movement || gesture.current || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const [dx, dy] = movement;
    savePosition(limitPosition(left + dx, top + dy, event.currentTarget));
  }

  const position = dragPosition ?? savedPosition ?? anchorPosition;
  return (
    <>
      <span ref={anchorRef} aria-hidden="true" className="block size-10" />
      {position &&
        createPortal(
          <button
            type="button"
            aria-label={chat ? "Converse com a Zuzu" : "Rever guia com a Zuzu"}
            aria-haspopup="dialog"
            aria-description="Use as setas para mover o ícone."
            title={
              chat
                ? "Converse com a Zuzu ou arraste para movê-la"
                : "Clique para rever o guia ou arraste a Zuzu para movê-la"
            }
            onClick={(event) => {
              if (event.detail === 0 || !suppressClick.current) onOpen();
            }}
            onKeyDown={moveWithKeyboard}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            className="fixed z-[45] grid size-10 touch-none cursor-grab select-none place-items-center rounded-full border border-wisen-borda bg-wisen-superficie shadow-sm transition-colors hover:bg-wisen-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wisen-titulo active:cursor-grabbing"
            style={{
              left: `clamp(0px, ${position.x}px, calc(100% - 2.5rem))`,
              top: `clamp(0px, ${position.y}px, calc(100% - 2.5rem))`,
            }}
          >
            <Image src={portrait} alt="" width={30} height={30} draggable={false} unoptimized />
          </button>,
          document.body,
        )}
    </>
  );
}

function TourSpotlight({ target }) {
  const [geometry, setGeometry] = useState(null);

  useLayoutEffect(() => {
    const desktop = document.querySelector(`[data-zuzu-tour-target="${target}"]`);
    const mobile = document.querySelector('[data-zuzu-tour-target="mobile-menu"]');
    desktop?.scrollIntoView?.({ block: "nearest" });

    function measure() {
      const onDesktop = Boolean(desktop?.getClientRects().length);
      const visible = onDesktop ? desktop : mobile;
      setGeometry(
        visible && {
          bounds: visible.getBoundingClientRect(),
          onDesktop,
          cardCenter: window.innerHeight / 2,
        },
      );
    }

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [target]);

  if (!geometry) return null;
  const { bounds, onDesktop, cardCenter } = geometry;
  const targetCenter = bounds.top + bounds.height / 2;
  const elbow = bounds.right + 10;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60]">
      <div
        className="absolute rounded-xl border-2 border-primary shadow-[0_0_0_150vmax_rgba(16,26,64,0.66)]"
        style={{
          top: bounds.top - 3,
          left: bounds.left - 3,
          width: bounds.width + 6,
          height: bounds.height + 6,
        }}
      />
      {onDesktop ? (
        <>
          <div
            className="absolute h-0.5 w-2 bg-primary"
            style={{ top: targetCenter, left: bounds.right + 3 }}
          />
          <div
            className="absolute w-0.5 bg-primary"
            style={{
              top: Math.min(targetCenter, cardCenter),
              left: elbow,
              height: Math.abs(targetCenter - cardCenter) + 2,
            }}
          />
          <div
            className="absolute h-0.5 w-10 bg-primary"
            style={{ top: cardCenter, left: elbow }}
          />
        </>
      ) : (
        <div
          className="absolute w-0.5 bg-primary"
          style={{
            top: bounds.bottom + 3,
            left: bounds.left + bounds.width / 2,
            height: Math.max(0, cardCenter - bounds.bottom),
          }}
        />
      )}
    </div>
  );
}

export function ClientZuzu({ activity }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ZuzuLauncher
        storageKey="wisen:client-zuzu:position"
        portrait={zuzuPortrait}
        chat
        onOpen={() => setOpen(true)}
      />
      <ZuzuChat key={activity?.id} open={open} onOpenChange={setOpen} activity={activity} />
    </>
  );
}

export function ZuzuTour({ steps, storageKey, portrait, autoStart = true, chat = false }) {
  const [stepIndex, setStepIndex] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;
  const owlOnRight = stepIndex % 2 === 1;

  useEffect(() => {
    if (!autoStart || !storageKey) return;
    try {
      if (window.localStorage.getItem(storageKey)) return;
    } catch {
      // The guide is still available when the browser blocks storage.
    }
    setStepIndex(0);
  }, [autoStart, storageKey]);

  function finishTour() {
    setStepIndex(null);
    try {
      if (storageKey) window.localStorage.setItem(storageKey, "seen");
    } catch {
      // Closing the guide does not depend on storage access.
    }
  }

  if (!storageKey) return null;

  return (
    <>
      <ZuzuLauncher
        key={storageKey}
        storageKey={`${storageKey}:position`}
        portrait={portrait}
        chat={chat}
        onOpen={() => (chat ? setChatOpen(true) : setStepIndex(0))}
      />
      {chat && (
        <ZuzuChat
          open={chatOpen}
          onOpenChange={setChatOpen}
          portrait={portrait}
          onTour={() => {
            setChatOpen(false);
            setStepIndex(0);
          }}
        />
      )}
      <Dialog.Root
        open={Boolean(step)}
        onOpenChange={(open) => {
          if (!open) finishTour();
        }}
        disablePointerDismissal
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-[60]" />
          {step && <TourSpotlight target={step.href} />}
          <Dialog.Popup className="fixed top-1/2 left-4 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[26rem] -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-wisen-borda bg-card p-5 text-wisen-titulo shadow-xl outline-none sm:left-[92px] sm:p-6 lg:left-[256px]">
            {step && (
              <>
                <div className={`flex items-start gap-3 ${owlOnRight ? "flex-row-reverse" : ""}`}>
                  <Image
                    key={step.href}
                    src={step.portrait ?? portrait}
                    alt=""
                    width={192}
                    height={192}
                    unoptimized
                    loading="eager"
                    className={`h-auto w-16 shrink-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 sm:w-24 ${step.owlPosition ?? "self-center"} ${owlOnRight ? "motion-safe:slide-in-from-right-2" : "motion-safe:slide-in-from-left-2"}`}
                  />
                  <div
                    aria-live="polite"
                    aria-atomic="true"
                    className={`relative min-w-0 flex-1 rounded-xl border border-wisen-borda bg-wisen-superficie p-3 before:absolute before:top-6 before:size-2.5 before:rotate-45 before:border-wisen-borda before:bg-wisen-superficie ${owlOnRight ? "before:-right-1.5 before:border-t before:border-r" : "before:-left-1.5 before:border-b before:border-l"}`}
                  >
                    <p className="mb-1 text-xs font-medium text-wisen-texto-suave">
                      Etapa {stepIndex + 1} de {steps.length}
                    </p>
                    <Dialog.Title className="text-xl font-semibold">{step.title}</Dialog.Title>
                    <Dialog.Description className="mt-2 text-sm leading-relaxed">
                      {step.description}
                    </Dialog.Description>
                  </div>
                </div>
                <p className="mt-3 text-sm text-wisen-texto-suave sm:hidden">
                  Depois de fechar o guia, abra o menu no topo da tela para acessar essas seções.
                </p>
                <div aria-hidden="true" className="mt-5 flex gap-1.5">
                  {steps.map(({ href }, index) => (
                    <span
                      key={href}
                      className={`h-1 flex-1 rounded-full ${index <= stepIndex ? "bg-wisen-destaque" : "bg-wisen-borda"}`}
                    />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Button type="button" variant="ghost" onClick={finishTour}>
                    Ver depois
                  </Button>
                  <div className="flex gap-2">
                    {stepIndex > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setStepIndex(stepIndex - 1)}
                      >
                        Voltar
                      </Button>
                    )}
                    <Button
                      type="button"
                      onClick={isLast ? finishTour : () => setStepIndex(stepIndex + 1)}
                    >
                      {isLast ? "Concluir" : "Próximo"}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
