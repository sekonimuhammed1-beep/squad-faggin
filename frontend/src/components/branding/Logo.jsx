
import { useTheme } from '../../theme.jsx';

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
  'mono-white': '/logos/symbol-light.svg',
};

const FULL_SIZES = {
  sm: 'h-10 w-auto max-w-[180px]',
  md: 'h-12 w-auto max-w-[220px]',
  lg: 'h-16 w-auto max-w-[280px]',
};

const MARK_SIZES = {
  sm: 'h-6 w-auto',
  md: 'h-8 w-auto',
  lg: 'h-10 w-auto',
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
  surface = 'auto',
  size = 'md',
  alt = 'Ọja IQ',
  className = '',
  ...rest
}) {
  const { dark } = useTheme();

  const resolvedSurface =
    surface === 'auto' ? (dark ? 'dark' : 'light') : surface;

  const src = resolveSrc(variant, resolvedSurface, size);

  const sizeClass =
    variant === 'mark'
      ? MARK_SIZES[size] || MARK_SIZES.md
      : FULL_SIZES[size] || FULL_SIZES.md;

  return (
    <img
      {...rest}
      src={src}
      alt={alt}
      className={`block shrink-0 object-contain ${sizeClass} ${className}`}
    />
  );
}
