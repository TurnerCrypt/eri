"use client";

import { useEffect, useRef } from "react";

/** Events that count as a user gesture, so play() is allowed after them even where autoplay is not. */
const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;

/**
 * The green curtain behind the hero. Muted and inline so phones may autoplay it. Where a phone
 * blocks autoplay (iPhone Low Power Mode, data saver, some in-app browsers) the first frame shows
 * as a still, with no play button, and the loop starts on the visitor's first tap or key.
 * With reduced motion asked for, it stays on the still.
 */
export function HeroLoop() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
      return;
    }
    video.muted = true;
    const start = () => {
      video.play().catch(() => {});
    };
    const onGesture = () => {
      start();
      GESTURES.forEach((e) => window.removeEventListener(e, onGesture));
    };
    start();
    GESTURES.forEach((e) => window.addEventListener(e, onGesture, { passive: true }));
    return () => GESTURES.forEach((e) => window.removeEventListener(e, onGesture));
  }, []);

  return (
    <video
      ref={ref}
      className="hero-loop absolute inset-0 -z-10 h-full w-full object-cover opacity-55"
      src="/images/hero-loop.mp4"
      poster="/images/hero-loop.jpg"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      tabIndex={-1}
      aria-hidden="true"
    />
  );
}
