import type { ReactNode } from 'react';

interface SumLineProps {
  label: string;
  value: string;
  isTotal?: boolean;
}

export const SumLine = ({ label, value, isTotal }: SumLineProps) => (
  <p className={isTotal ? 'sum-line total' : 'sum-line'}>
    <span>{label}</span>
    <span className="number">{value}</span>
  </p>
);

interface BarProps {
  label: string;
  value: string;
  /** Shown softly after the value, such as "of Rs 5,000" or "26%". */
  extra?: ReactNode;
  /** How much of the track is filled, from 0 to 1. */
  share: number;
  highlight?: boolean;
}

export const Bar = ({ label, value, extra, share, highlight }: BarProps) => (
  <div className="bar">
    <p>
      <span>{label}</span>
      <b className="number">
        {value} {extra && <span className="soft">{extra}</span>}
      </b>
    </p>
    <div className="bar-track">
      <div
        className={highlight ? 'bar-fill highlight' : 'bar-fill'}
        style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }}
      />
    </div>
  </div>
);
