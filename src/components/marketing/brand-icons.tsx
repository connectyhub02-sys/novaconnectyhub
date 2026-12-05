import * as React from "react";

interface BrandIconProps {
  size?: number;
  className?: string;
}

export function WhatsAppBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="11" fill="#25D366" />
      <path
        d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function InstagramBrandIcon({ size = 16, className }: BrandIconProps) {
  const gradId = React.useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="10%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="65%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill={`url(#${gradId})`} />
      <rect x="6" y="6" width="12" height="12" rx="3.6" stroke="#FFFFFF" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="2.8" stroke="#FFFFFF" strokeWidth="1.75" />
      <circle cx="15.8" cy="8.2" r="0.95" fill="#FFFFFF" />
    </svg>
  );
}

export function FacebookBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        d="M15.12 15.22l.48-3.12h-3v-2.02c0-.85.42-1.69 1.76-1.69h1.36V5.74s-1.24-.21-2.42-.21c-2.47 0-4.08 1.5-4.08 4.2v2.37H6.5v3.12h2.72v7.54a10.9 10.9 0 0 0 3.38 0v-7.54h2.52Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function MessengerBrandIcon({ size = 16, className }: BrandIconProps) {
  const gradId = React.useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0099FF" />
          <stop offset="55%" stopColor="#A033FF" />
          <stop offset="100%" stopColor="#FF5280" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C6.48 2 2 6.14 2 11.25c0 2.91 1.45 5.51 3.72 7.21V22l3.4-1.87c.9.25 1.87.38 2.88.38 5.52 0 10-4.14 10-9.26S17.52 2 12 2Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M13 14.35l-2.55-2.72-4.97 2.72 5.47-5.8 2.61 2.72 4.91-2.72-5.47 5.8Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function YouTubeBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#FF0000" />
      <path d="M10 9.2l5.4 2.8-5.4 2.8V9.2Z" fill="#FFFFFF" />
    </svg>
  );
}

export function TikTokBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#111114" stroke="rgba(255,255,255,0.16)" />
      <path
        d="M14.3 6.2c.6 1 1.55 1.75 2.75 1.9v2.1c-1.08-.03-2.06-.37-2.85-.96v4.66a4.1 4.1 0 1 1-3.55-4.06v2.15a2 2 0 1 0 1.45 1.91V5.6h2.2v.6Z"
        fill="#00F2EA"
        transform="translate(-0.65 -0.45)"
      />
      <path
        d="M14.3 6.2c.6 1 1.55 1.75 2.75 1.9v2.1c-1.08-.03-2.06-.37-2.85-.96v4.66a4.1 4.1 0 1 1-3.55-4.06v2.15a2 2 0 1 0 1.45 1.91V5.6h2.2v.6Z"
        fill="#FF0050"
        transform="translate(0.65 0.45)"
      />
      <path
        d="M14.3 6.2c.6 1 1.55 1.75 2.75 1.9v2.1c-1.08-.03-2.06-.37-2.85-.96v4.66a4.1 4.1 0 1 1-3.55-4.06v2.15a2 2 0 1 0 1.45 1.91V5.6h2.2v.6Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function MetaBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="11" fill="#0866FF" />
      <path
        d="M7.6 15.8c-1.35 0-2.35-1.18-2.35-2.95 0-2.18 1.25-4.65 3.1-4.65 1.4 0 2.4 1.08 3.65 3.1 1.25-2.02 2.25-3.1 3.65-3.1 1.85 0 3.1 2.47 3.1 4.65 0 1.77-1 2.95-2.35 2.95-1.22 0-2.15-.82-3.4-2.85l-1-1.6-1 1.6c-1.25 2.03-2.18 2.85-3.4 2.85Z"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GoogleBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="11" fill="#FFFFFF" />
      <path
        d="M17.8 12.15c0-.44-.04-.86-.11-1.27H12v2.41h3.25a2.78 2.78 0 0 1-1.2 1.82v1.51h1.95c1.14-1.05 1.8-2.6 1.8-4.47Z"
        fill="#4285F4"
      />
      <path
        d="M12 18c1.63 0 3-.54 4-1.46l-1.95-1.51c-.54.36-1.23.58-2.05.58-1.58 0-2.92-1.07-3.4-2.5H6.6v1.56A6.01 6.01 0 0 0 12 18Z"
        fill="#34A853"
      />
      <path
        d="M8.6 13.11A3.6 3.6 0 0 1 8.41 12c0-.38.07-.76.19-1.11V9.33H6.6A6.01 6.01 0 0 0 6 12c0 .97.23 1.89.6 2.67l2-1.56Z"
        fill="#FBBC05"
      />
      <path
        d="M12 8.39c.89 0 1.68.3 2.31.9l1.73-1.73A5.97 5.97 0 0 0 12 6a6.01 6.01 0 0 0-5.4 3.33l2 1.56c.48-1.43 1.82-2.5 3.4-2.5Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function PixBrandIcon({ size = 16, className }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#0B2E2B" stroke="#32BCAD" strokeWidth="1.2" />
      <path
        d="M12 5.4l4.6 4.6-4.6 4.6L7.4 10 12 5.4Zm0 3.3L10.7 10 12 11.3 13.3 10 12 8.7Z"
        fill="#32BCAD"
        transform="translate(0 2)"
      />
    </svg>
  );
}
