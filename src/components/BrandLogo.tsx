export function BrandLogo({ size = 48 }: { size?: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}metricia_logo_192.png`}
      srcSet={`${import.meta.env.BASE_URL}metricia_logo_192.png 1x, ${import.meta.env.BASE_URL}metricia_logo_512.png 2x`}
      width={size}
      height={size}
      alt="Metricia logo"
      draggable={false}
      className="shrink-0 select-none"
      style={{ width: size, height: size, objectFit: 'contain' }}
    />
  );
}
