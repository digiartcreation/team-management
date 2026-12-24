"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useActionState, useState } from "react";
import ClickToSubmitForm from "@/components/ui/ClickToSubmitForm";
import SubmitButton from "@/components/ui/SubmitButton";
import { MAX_IMAGE_BYTES, formatFileSize } from "@/lib/uploads";
import { saveIdea } from "../actions";

const RichTextEditor = dynamic(() => import("@/components/documentation/RichTextEditor"), {
  ssr: false,
  loading: () => <div role="status" className="grid min-h-56 place-items-center rounded-lg border border-slate-200 text-sm text-slate-500">Loading editor…</div>,
});

export default function IdeaForm({ id, initialTitle, initialDescription }: {
  id?: string;
  initialTitle: string;
  initialDescription: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [uploading, setUploading] = useState(false);
  const [error, action] = useActionState(saveIdea, "");

  return (
    <ClickToSubmitForm action={action} className="idea-form grid grid-cols-1 gap-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {id && <input type="hidden" name="id" value={id} />}
      <label className="grid gap-2 text-sm font-medium text-slate-800">Title
        <input name="title" value={title} onChange={event => setTitle(event.target.value)}
          required maxLength={150} placeholder="Give your idea a short title"
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-normal" />
      </label>
      <div className="grid grid-cols-1 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-sm font-medium text-slate-800">Description</span>
          <span className="text-xs text-slate-500">Up to 5,000 characters</span>
        </div>
        <input type="hidden" name="description" value={description} />
        <RichTextEditor label="Idea description" initialData={initialDescription}
          onChange={setDescription} onPendingChange={setUploading}
          placeholder="Describe your idea…" />
        <span className="text-xs text-slate-500" role="status">
          {uploading ? "Uploading images…" : (
            <>Upload, paste or drop PNG, JPEG, GIF or WebP images up to {formatFileSize(MAX_IMAGE_BYTES)} each.</>
          )}
        </span>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
        <Link href="/ideas" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700">Cancel</Link>
        <SubmitButton disabled={uploading} pendingLabel="Saving…" className="min-h-11 rounded-lg bg-slate-950 px-5 text-sm font-medium text-white hover:bg-slate-800 max-sm:flex-1">
          {id ? "Save changes" : "Submit idea"}
        </SubmitButton>
      </div>
    </ClickToSubmitForm>
  );
}
