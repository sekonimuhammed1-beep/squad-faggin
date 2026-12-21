
/**
 * Ọja IQ logo.
 *
 * Props
 * - variant: "full" | "mark" (default: "full")
 * - surface: "light" | "dark" | "mono" | "mono-white"
 *   Describes the background the logo is placed on.
 * - size: "sm" | "md" | "lg" (default: "md")
 * - alt: accessible name (default: "Ọja IQ")
 * - className: optional classes merged onto the image.
 *
 * Assets are served from /logos/ and stored under frontend/public/logos/.
 */

const FULL_ASSETS = {
  light: '/logos/primary-light.svg',
  dark: '/logos/primary-dark.svg',
  mono: '/logos/primary-mono.svg',
  'mono-white': '/logos/primary-mono-white.svg',
};

const MARK_ASSETS = {
  light: '/logos/symbol-light.svg',
  dark: '/logos/symbol-dark.svg',
  mono: '/logos/symbol-mono.svg',
  // No dedicated white-only symbol asset exists.
  'mono-white': '/logos/symbol-light.svg',
};

const FULL_SIZES = {
  sm: 'h-8',
  md: 'h-10',
  lg: 'h-14',
};

const MARK_SIZES = {
  sm: 'h-6',
  md: 'h-8',
  lg: 'h-10',
};

function resolveSrc(variant, surface, size) {
  if (variant === 'mark') {
    if (surface === 'light' && size === 'sm') {
      return '/logos/symbol-small-light.svg';
    }

    return MARK_ASSETS[surface] || MARK_ASSETS.light;
  }

  return FULL_ASSETS[surface] || FULL_ASSETS.light;
}

export default function Logo({
  variant = 'full',
  surface = 'light',
  size = 'md',
  alt = 'Ọja IQ',
  className = '',
  ...rest
}) {
  const src = resolveSrc(variant, surface, size);

  const sizeClass =
    variant === 'mark'
      ? MARK_SIZES[size] || MARK_SIZES.md
      : FULL_SIZES[size] || FULL_SIZES.md;

  const classes = ['object-contain', sizeClass, className]
    .filter(Boolean)
    .join(' ');

  return (
    <img
      {...rest}
      src={src}
      alt={alt}
      className={classes}
    />
  );
}
