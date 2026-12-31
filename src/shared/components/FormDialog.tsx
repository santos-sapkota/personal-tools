import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';

/** A mistake the person can fix. Its message is shown in the form. */
export class FormError extends Error {}

interface Props {
  title: string;
  /** A small button beside the title. */
  titleButton?: ReactNode;
  /** Left out when tapping something in the form is enough. */
  submitLabel?: string;
  /** Saves the form. Throw a FormError to keep it open and say what's wrong. */
  onSubmit?: () => Promise<void>;
  onClose: () => void;
  /** More buttons. They share a row with Cancel, below the main button. */
  otherButtons?: ReactNode;
  children: ReactNode;
}

export function FormDialog(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const errorText = useRef<HTMLParagraphElement>(null);
  const titleId = useId();
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    const first = element.querySelector<HTMLInputElement>('[data-focus-first]');
    (first ?? element.querySelector('input'))?.focus();
  }, []);
  useEffect(() => {
    if (error) errorText.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      await props.onSubmit?.();
    } catch (problem) {
      setError(messageFor(problem));
      setIsSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={props.onClose}>
      <form onSubmit={submit} noValidate autoComplete="off">
        <div className="form-title">
          <h2 id={titleId}>{props.title}</h2>
          {props.titleButton}
        </div>
        {props.children}
        {error && (
          <p ref={errorText} className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className={props.otherButtons ? 'form-buttons main-on-top' : 'form-buttons'}>
          {props.submitLabel && <button className="primary">{props.submitLabel}</button>}
          {props.otherButtons}
          <button type="button" onClick={props.onClose}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function messageFor(problem: unknown): string {
  if (problem instanceof FormError) return problem.message;
  console.error(problem);
  return problem instanceof DOMException && problem.name === 'QuotaExceededError'
    ? 'This device is out of space, so that wasn’t saved. Free some space and try again.'
    : 'That didn’t save. Close and reopen the app, then try again.';
}
