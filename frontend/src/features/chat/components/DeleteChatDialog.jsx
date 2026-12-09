import { useEffect, useId, useRef, useState } from "react";

export default function DeleteChatDialog({ chat, onDelete, onDismiss }) {
  const dialog = useRef(null);
  const cancelButton = useRef(null);
  const deleting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    cancelButton.current?.focus();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (deleting.current) return;
    deleting.current = true;
    setPending(true);
    setError(false);
    const deleted = await onDelete(chat.id);
    if (deleted) {
      dialog.current?.close();
      return;
    }
    deleting.current = false;
    setPending(false);
    setError(true);
  };

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onClose={onDismiss} onCancel={(event) => { if (deleting.current) event.preventDefault(); }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border-strong bg-surface-elevated p-5 text-text-primary backdrop:bg-black/60">
      <form className="grid gap-4" onSubmit={submit}>
        <h2 id={titleId} className="text-lg font-semibold">Delete conversation?</h2>
        <p id={descriptionId} className="wrap-anywhere text-sm text-text-secondary">Delete “{chat.title}” from your research history?</p>
        {error && <p role="alert" className="text-sm text-text-primary">Could not delete this conversation. Try again or cancel.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button ref={cancelButton} type="button" disabled={pending} onClick={() => dialog.current.close()}
            className="min-h-11 rounded-lg border border-border-strong px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={pending}
            className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary disabled:opacity-50">
            {pending ? "Deleting…" : "Delete conversation"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
