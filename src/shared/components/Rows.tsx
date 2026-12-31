import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface RowText {
  icon?: IconName;
  title: string;
  note?: string;
  value?: string;
  valueNote?: string;
}

function RowContent({ icon, title, note, value, valueNote }: RowText) {
  return (
    <>
      {icon && <Icon name={icon} />}
      <span className="row-text">
        {title}
        {note && <small>{note}</small>}
      </span>
      {value && (
        <span className="row-value">
          <b className="number">{value}</b>
          {valueNote && <small>{valueNote}</small>}
        </span>
      )}
    </>
  );
}

export const Row = (props: RowText) => (
  <div className="row">
    <RowContent {...props} />
  </div>
);

export const ButtonRow = ({ onClick, ...text }: RowText & { onClick: () => void }) => (
  <button className="row" onClick={onClick}>
    <RowContent {...text} />
  </button>
);

export const LinkRow = ({ href, ...text }: RowText & { href: string }) => (
  <a className="row" href={href}>
    <RowContent {...text} />
  </a>
);

/** A row that opens to show more. */
export const OpeningRow = ({ children, ...text }: RowText & { children: ReactNode }) => (
  <details>
    <summary className="row">
      <RowContent {...text} />
    </summary>
    <div className="row-details">{children}</div>
  </details>
);

/** A row that opens to show more rows, such as hidden accounts. */
export const RowGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <details>
    <summary className="row soft">
      <RowContent title={title} />
    </summary>
    {children}
  </details>
);
