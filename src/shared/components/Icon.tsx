/** Simple line drawings, on a 24 by 24 grid. Each is one or more SVG paths. */
const DRAWINGS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  people:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  history: 'M12 7v5l3.5 2M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5',
  chart: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  settings:
    'M4 7h9M19 7h1M4 17h1M11 17h9M13 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  sync: 'M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5L20 15M20 20v-5h-5',
  out: 'M7 17L17 7M9 7h8v8',
  in: 'M17 7L7 17M15 17H7V9',
  move: 'M4 9h15M15 5l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  split: 'M12 20v-7M12 13L5 6M12 13l7-7M5 11V6h5M14 6h5v5',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  give: 'M12 20s-7-4.3-7-9.3A3.7 3.7 0 0 1 12 8.3a3.7 3.7 0 0 1 7 2.4c0 5-7 9.3-7 9.3z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  back: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6',
  document: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  tag: 'M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01',
} as const;

export type IconName = keyof typeof DRAWINGS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg
    className="icon"
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={DRAWINGS[name]} />
  </svg>
);
