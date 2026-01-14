import React from 'react';

interface XIconProps {
  ariaLabel?: string;
}

export const xIcon: React.FC<XIconProps> = ({ ariaLabel = 'X' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="14"
      role="img"
      aria-label={ariaLabel}
    >
      <path d="M15.6.17h-2.86c-.3 0-.58.16-.73.41L9.12 5.65 5.48.59C5.33.33 5.05.17 4.76.17H.17l5.3 7.46L.14 14.8h2.86c.3 0 .58-.16.73-.41l3.95-5.68 4.01 5.68c.15.25.43.41.73.41h4.59L10.5 7.63 15.6.17zM6.28 7.8l-.38-.54-3.5-4.95h1.5l3.01 4.25 3.05 4.31h-1.5L6.28 7.8z" />
    </svg>
  );
};
