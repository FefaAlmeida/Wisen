import Image from "next/image";

export function WisenLogo({ className = "", onSurface = false, ...props }) {
  return (
    <Image
      src="/logoWisen-simbolo-transparente.png"
      className={`wisen-logo ${onSurface ? "wisen-logo-on-surface" : ""} ${className}`}
      {...props}
    />
  );
}

function LogoFilter({ onSurface = false }) {
  const id = onSurface ? "wisen-logo-surface-palette" : "wisen-logo-palette";
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      {/* Gold has a higher red than blue component. The pale strokes fall outside this mask. */}
      <feColorMatrix
        in="SourceGraphic"
        type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 0 -5 0 -0.2"
        result="goldMask"
      />
      <feFlood floodColor={onSurface ? "var(--wisen-logo-surface-accent)" : "var(--primary)"} />
      <feComposite in2="goldMask" operator="in" />
      <feComposite in2="SourceAlpha" operator="in" result="accent" />
      {onSurface && (
        <>
          <feFlood floodColor="var(--foreground)" />
          <feComposite in2="SourceAlpha" operator="in" result="surfaceInk" />
        </>
      )}
      <feComposite in={onSurface ? "surfaceInk" : "SourceGraphic"} in2="goldMask" operator="out" />
      <feComposite in2="accent" operator="arithmetic" k2="1" k3="1" />
    </filter>
  );
}

export function WisenLogoFilters() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute overflow-hidden">
      <defs>
        <LogoFilter />
        <LogoFilter onSurface />
      </defs>
    </svg>
  );
}
