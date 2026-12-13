import styles from "./heroBackground.module.css";

export default function HeroBackground() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <div className={styles.scene}>
        {/* biome-ignore lint/performance/noImgElement: Serve the fixed-resolution WebP directly. */}
        <img
          src="/globoWisen-landing-2048.webp"
          alt=""
          width={2048}
          height={1467}
          fetchPriority="high"
          className={styles.image}
        />
        <div className={styles.pulseTrack}>
          <div className={styles.pulse} />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-1 h-[clamp(5rem,16svh,11rem)] bg-linear-to-b from-wisen-landing/0 to-wisen-landing" />
    </div>
  );
}
