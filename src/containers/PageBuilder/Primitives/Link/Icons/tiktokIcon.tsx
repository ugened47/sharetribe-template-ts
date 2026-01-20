import React from 'react';

interface TiktokIconProps {
  ariaLabel?: string;
}

export const tiktokIcon: React.FC<TiktokIconProps> = ({ ariaLabel = 'TikTok' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="16"
      role="img"
      aria-label={ariaLabel}
    >
      <path d="M11.79.26a3.83 3.83 0 0 0-2.48.93V12.6a3.2 3.2 0 1 1-2.17-3.03V6.8a5.85 5.85 0 1 0 3.9 5.5V2.74c.73.3 1.54.45 2.35.43.3 0 .59-.02.88-.06V.4c-.29.04-.59.06-.88.06a3.83 3.83 0 0 1-1.6-.2z" />
    </svg>
  );
};
