import type { ReactNode } from 'react';

interface Props {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

export function Screen({ title, action, children }: Props) {
  return (
    <main className="screen">
      <div className="screen-title">
        <h1>{title}</h1>
        {action}
      </div>
      {children}
    </main>
  );
}
