import { createContext, Fragment, useContext, useState, type ReactNode } from 'react';

/** Draws a form, given what to call when it closes. */
type DrawForm = (onClose: () => void) => ReactNode;

const FormsContext = createContext<(draw: DrawForm) => void>(() => {});

/** Gives a function that opens a form over whatever screen is showing. */
export const useOpenForm = () => useContext(FormsContext);

export function FormsProvider({ children }: { children: ReactNode }) {
  const [form, setForm] = useState<{ id: number; draw: DrawForm } | null>(null);
  return (
    <FormsContext value={(draw) => setForm({ id: Date.now(), draw })}>
      {children}
      {form && <Fragment key={form.id}>{form.draw(() => setForm(null))}</Fragment>}
    </FormsContext>
  );
}
