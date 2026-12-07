import React from 'react';

interface WaxSealProps {
  size?: number;
  label?: string;
  className?: string;
}

/**
 * Original custom-drawn generic crimson wax seal emblem.
 * No third-party trademarks or broadcast assets.
 */
export const WaxSeal: React.FC<WaxSealProps> = ({
  size = 36,
  label = 'TF',
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M32 3C36 3 39 5.5 42.5 6.5C46 7.5 50 7 52.5 9.5C55 12 54.5 16 56 19.5C57.5 23 60.5 25.5 61 29.5C61.5 33.5 59 36.5 58 40C57 43.5 57.5 47.5 55 50.5C52.5 53.5 48.5 53 45 55C41.5 57 38.5 60.5 34.5 61C30.5 61.5 27.5 59 24 58C20.5 57 16.5 57.5 13.5 55C10.5 52.5 11 48.5 9 45C7 41.5 3.5 38.5 3 34.5C2.5 30.5 5 27.5 6 24C7 20.5 6.5 16.5 9 13.5C11.5 10.5 15.5 11 19 9C22.5 7 25.5 3.5 29.5 3C30.3 2.9 31.2 3 32 3Z"
      fill="#B8292F"
    />
    <circle
      cx="32"
      cy="32"
      r="21"
      stroke="#8D1C21"
      strokeWidth="2"
      fill="#A82329"
    />
    <circle
      cx="32"
      cy="32"
      r="17.5"
      stroke="#E28D91"
      strokeWidth="0.9"
      strokeDasharray="2 2"
      fill="none"
    />
    <text
      x="32"
      y="37"
      textAnchor="middle"
      fill="#F7F5F0"
      fontFamily="'Courier Prime', 'IBM Plex Mono', monospace"
      fontWeight="700"
      fontSize={label.length > 2 ? '11' : '15'}
      letterSpacing="1"
    >
      {label}
    </text>
  </svg>
);
