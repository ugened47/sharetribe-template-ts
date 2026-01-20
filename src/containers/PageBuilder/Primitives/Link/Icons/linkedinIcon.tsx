import React from 'react';

interface LinkedinIconProps {
  ariaLabel?: string;
}

export const linkedinIcon: React.FC<LinkedinIconProps> = ({ ariaLabel = 'LinkedIn' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      role="img"
      aria-label={ariaLabel}
    >
      <path d="M14.81.24H1.19C.66.24.24.66.24 1.19v13.62c0 .53.42.95.95.95h13.62c.53 0 .95-.42.95-.95V1.19c0-.53-.42-.95-.95-.95zM4.77 13.58H2.52V6.04h2.25v7.54zM3.65 5.08a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm10.38 8.5h-2.25V9.92c0-.84-.02-1.92-1.17-1.92-1.17 0-1.35.91-1.35 1.86v3.72h-2.25V6.04h2.16v1.03h.03c.3-.57 1.03-1.17 2.12-1.17 2.27 0 2.69 1.49 2.69 3.43v4.25z" />
    </svg>
  );
};
