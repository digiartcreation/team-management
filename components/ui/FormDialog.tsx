"use client";

import { startTransition, useActionState, useId, useRef, useState, type ReactNode } from "react";

type Props = {
  title: string;
  trigger: string;
  submit: string;
  className?: string;
  action: (data: FormData) => Promise<string | void>;
  children: ReactNode;
};

export default function FormDialog(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className={props.className ?? "rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"}>
        {props.trigger}
      </button>
      {open && <Dialog {...props} close={() => setOpen(false)} />}
    </>
  );
}

function Dialog({ title, submit, action, children, close }: Props & { close: () => void }) {
  const heading = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, save, pending] = useActionState(async (_: string, data: FormData) => {
    const message = await action(data);
    if (!message) ref.current?.close();
    return message || "";
  }, "");
  return (
    <dialog ref={node => { ref.current = node; if (node && !node.open) node.showModal(); }}
      onClose={close} onCancel={e => { if (pending) e.preventDefault(); }} aria-labelledby={heading}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 shadow-xl backdrop:bg-slate-950/40">
      <form onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => save(data));
      }} className="grid gap-5 p-5 sm:p-6">
        <h2 id={heading} className="text-xl font-semibold text-slate-950">{title}</h2>
        {children}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" disabled={pending} onClick={close} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={pending} className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">
            {pending ? "Saving…" : submit}
          </button>
        </div>
      </form>
    </dialog>
  );
}
