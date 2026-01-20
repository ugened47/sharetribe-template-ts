import React from 'react';

interface YoutubeIconProps {
  ariaLabel?: string;
}

export const youtubeIcon: React.FC<YoutubeIconProps> = ({ ariaLabel = 'YouTube' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="13"
      role="img"
      aria-label={ariaLabel}
    >
      <path d="M17.24 2.25c-.2-.74-.78-1.32-1.52-1.52C14.19.44 9.01.44 9.01.44S3.83.44 2.3.73c-.74.2-1.32.78-1.52 1.52C.5 3.78.5 6.56.5 6.56s0 2.78.28 3.31c.2.74.78 1.32 1.52 1.52 1.53.29 6.71.29 6.71.29s5.18 0 6.71-.29c.74-.2 1.32-.78 1.52-1.52.28-.53.28-3.31.28-3.31s0-2.78-.28-3.31zM7.2 9.07V4.05l4.48 2.51-4.48 2.51z" />
    </svg>
  );
};
