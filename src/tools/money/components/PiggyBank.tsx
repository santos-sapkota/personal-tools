import { useEffect, useRef, useState } from 'react';

interface Props {
  /** How much of this month's income is left, from 0 to 1. Fills the pig that far. */
  share: number;
  /** A coin drops in whenever this goes up. */
  entryCount: number;
}

export function PiggyBank({ share, entryCount }: Props) {
  const countBefore = useRef(entryCount);
  const [isDropping, setIsDropping] = useState(false);
  useEffect(() => {
    if (entryCount > countBefore.current) setIsDropping(true);
    countBefore.current = entryCount;
  }, [entryCount]);

  return (
    <svg
      className={isDropping ? 'piggy-bank dropping' : 'piggy-bank'}
      viewBox="0 0 440 340"
      role="img"
      aria-label={`Piggy bank: ${Math.round(share * 100)}% of this month’s income kept`}
    >
      <defs>
        <clipPath id="pig-window">
          <circle cx="212" cy="196" r="74" />
        </clipPath>
        <clipPath id="pig-body">
          <ellipse cx="212" cy="190" rx="146" ry="112" />
        </clipPath>
      </defs>
      <ellipse cx="216" cy="318" rx="160" ry="12" fill="#33141f" opacity=".16" />
      <g className="falling-coin" onAnimationEnd={() => setIsDropping(false)}>
        <circle cx="206" cy="24" r="20" fill="#ffca45" />
        <circle cx="206" cy="24" r="13" fill="none" stroke="#d99a12" strokeWidth="3" />
      </g>
      <g className="pig-shape">
        <path
          d="M66 178c-30 4-38-22-20-28 15-4 20 16 4 22-14 5-30-4-30-18"
          fill="none"
          stroke="#e0587f"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M112 262h48v44a10 10 0 0 1-10 10h-28a10 10 0 0 1-10-10zM262 262h48v44a10 10 0 0 1-10 10h-28a10 10 0 0 1-10-10z"
          fill="#e0587f"
        />
        <ellipse cx="212" cy="190" rx="146" ry="112" fill="#ff86a6" />
        <g clipPath="url(#pig-body)">
          <path d="M50 240c90 70 240 70 330-30v110H50z" fill="#ee6a8f" />
          <ellipse
            cx="150"
            cy="104"
            rx="58"
            ry="13"
            fill="#ffb3c6"
            transform="rotate(-18 150 104)"
          />
        </g>
        <rect x="176" y="84" width="62" height="9" rx="4.5" fill="#8f2146" />
        <path d="M268 104c0-40 22-58 50-60 6 26 0 52-22 74z" fill="#e0587f" />
        <path d="M279 100c2-24 13-36 28-41 1 18-3 32-15 46z" fill="#ffb3c6" />
        <ellipse cx="350" cy="190" rx="33" ry="38" fill="#ffa3bc" />
        <ellipse cx="343" cy="190" rx="7" ry="12" fill="#a32a53" />
        <ellipse cx="362" cy="190" rx="6" ry="11" fill="#a32a53" />
        <circle cx="306" cy="150" r="9" fill="#33141f" />
        <circle cx="309" cy="147" r="3" fill="#fff" />
        <path
          d="M298 222q14 14 30 6"
          fill="none"
          stroke="#8f2146"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="212" cy="196" r="78" fill="#ffd3de" />
        <circle cx="212" cy="196" r="74" fill="#fff4f7" />
        <g clipPath="url(#pig-window)">
          <Coins share={share} />
        </g>
        <path
          d="M156 170a62 62 0 0 1 34-32"
          fill="none"
          stroke="#fff"
          strokeWidth="8"
          strokeLinecap="round"
          opacity=".9"
        />
      </g>
    </svg>
  );
}

const FLOOR = 264;
const FULL_HEIGHT = 148;
const COIN_HEIGHT = 11;
const COIN_SPACING = 40;

/** Rows of coins from the bottom up, each row shifted half a coin from the one below. */
function Coins({ share }: { share: number }) {
  const rows = Math.ceil((FULL_HEIGHT * share - 6) / COIN_HEIGHT);
  return Array.from({ length: Math.max(0, rows) }, (_, row) => {
    const y = FLOOR - row * COIN_HEIGHT;
    return [0, 1, 2, 3, 4].map((column) => {
      const x = 132 + (row % 2) * (COIN_SPACING / 2) + column * COIN_SPACING;
      return (
        <g key={`${row}-${column}`}>
          <ellipse cx={x} cy={y + 4} rx="21" ry="9" fill="#d99a12" />
          <ellipse cx={x} cy={y} rx="21" ry="9" fill="#ffca45" />
        </g>
      );
    });
  });
}
