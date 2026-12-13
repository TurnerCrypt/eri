/**
 * The green curtain behind the hero, as an animated AVIF image rather than a video. Phones refuse to
 * autoplay video in Low Power Mode and in some in-app browsers, and draw a play button over it; an
 * image plays as soon as it loads, everywhere, and never gets controls. With reduced motion asked
 * for, the first frame shows still; a browser without AVIF gets the same still.
 */
export function HeroLoop() {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet="/images/hero-loop.jpg" />
      <source type="image/avif" srcSet="/images/hero-loop.avif" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/hero-loop.jpg"
        alt=""
        draggable={false}
        fetchPriority="high"
        className="hero-loop absolute inset-0 -z-10 h-full w-full object-cover opacity-55"
      />
    </picture>
  );
}
