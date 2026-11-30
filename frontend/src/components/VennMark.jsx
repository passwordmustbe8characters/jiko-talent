export function VennLogo({ className = 'h-7 w-auto', variant = 'auto' }) {
  if (variant === 'cobalt') {
    return (
      <img
        src="/brand/venn-logo-cobalt.png"
        alt="Venn"
        className={`object-contain select-none ${className}`}
      />
    );
  }

  if (variant === 'white') {
    return (
      <img
        src="/brand/venn-logo-white.png"
        alt="Venn"
        className={`object-contain select-none ${className}`}
      />
    );
  }

  return (
    <>
      <img
        src="/brand/venn-logo-dark.png"
        alt="Venn"
        className={`block dark:hidden object-contain select-none ${className}`}
      />
      <img
        src="/brand/venn-logo-white.png"
        alt="Venn"
        className={`hidden dark:block object-contain select-none ${className}`}
      />
    </>
  );
}

export default function VennMark({ size = 24, variant = 'cobalt', className = '' }) {
  if (variant === 'auto') {
    return (
      <>
        <img
          src="/brand/venn-mark-dark.png"
          alt="Venn"
          style={{ width: size, height: size }}
          className={`block dark:hidden object-contain select-none ${className}`}
        />
        <img
          src="/brand/venn-mark-white.png"
          alt="Venn"
          style={{ width: size, height: size }}
          className={`hidden dark:block object-contain select-none ${className}`}
        />
      </>
    );
  }

  return (
    <img
      src="/brand/venn-mark-cobalt.png"
      alt="Venn"
      style={{ width: size, height: size }}
      className={`object-contain select-none ${className}`}
    />
  );
}