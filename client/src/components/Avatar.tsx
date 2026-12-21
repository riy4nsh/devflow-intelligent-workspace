import { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { DEFAULT_AVATAR_ID, resolveAvatarSrc } from '@devflow/shared';

export interface AvatarProps {
  name: string;
  avatarId?: string | null;
  email?: string | null;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  roleLabel?: string;
  showTooltip?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

const ICON_SIZES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

const DEFAULT_FALLBACK_SRC = `/avatars/${DEFAULT_AVATAR_ID}.png`;

export function Avatar({
  name,
  avatarId,
  email,
  color = '#4338ca',
  size = 'sm',
  className = '',
  roleLabel,
  showTooltip = true,
}: AvatarProps) {
  const primarySrc = resolveAvatarSrc(avatarId, email ?? name);
  const [src, setSrc] = useState(primarySrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(primarySrc);
    setFailed(false);
  }, [primarySrc]);

  const tooltip = showTooltip ? (roleLabel ? `${name} · ${roleLabel}` : name) : undefined;

  return (
    <span
      title={tooltip}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-slate-900/10 shadow-sm transition-all duration-200 ease-out hover:scale-105 hover:shadow-md dark:ring-white/15 ${SIZE_CLASSES[size]} ${className}`}
      style={{ backgroundColor: color }}
    >
      {failed ? (
        <User
          className={`${ICON_SIZES[size]} text-white/90`}
          aria-label={`${name} profile avatar`}
        />
      ) : (
        <img
          src={src}
          alt={`${name} profile avatar`}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (src !== DEFAULT_FALLBACK_SRC) {
              setSrc(DEFAULT_FALLBACK_SRC);
            } else {
              setFailed(true);
            }
          }}
          className="h-full w-full select-none object-cover"
        />
      )}
    </span>
  );
}
