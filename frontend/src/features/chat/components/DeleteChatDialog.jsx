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
      className="w-[min(28rem,calc(100%-2rem))] rounded-2xl border bg-surface-elevated p-6">
      <form className="grid gap-4" onSubmit={submit}>
        <h2 id={titleId} className="text-lg font-semibold">Delete conversation?</h2>
        <p id={descriptionId} className="wrap-anywhere text-sm text-text-secondary">Delete “{chat.title}” from your research history?</p>
        {error && <p role="alert" className="text-sm text-text-primary">Could not delete this conversation. Try again or cancel.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button ref={cancelButton} type="button" disabled={pending} onClick={() => dialog.current.close()}
            className="btn-secondary disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={pending}
            className="min-h-11 rounded-full bg-danger px-4 font-semibold text-primary-fg disabled:opacity-50">
            {pending ? "Deleting…" : "Delete conversation"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
