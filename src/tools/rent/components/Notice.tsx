import type { ReactNode } from 'react';

/** Something to know or do, with an optional button. */
export const Notice = ({ text, children }: { text: string; children?: ReactNode }) => (
  <div className="notice">
    <p>{text}</p>
    {children}
  </div>
);
