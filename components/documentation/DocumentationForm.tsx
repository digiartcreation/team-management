"use client";

import DocumentSharing, { type SharingProps } from "./DocumentSharing";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useActionState, useState } from "react";
import ClickToSubmitForm from "@/components/ui/ClickToSubmitForm";
import SubmitButton from "@/components/ui/SubmitButton";
import { MAX_IMAGE_BYTES, formatFileSize } from "@/lib/uploads";
import type { DocumentationFormState } from "@/app/documentation/actions";

// CKEditor works on the browser's DOM, so it is loaded there and never
// rendered on the server.
const RichTextEditor = dynamic(
  () => import("@/components/documentation/RichTextEditor"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-80 items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-sm text-slate-400">
        Loading editor...
      </div>
    ),
  }
);

type DocumentationFormProps = SharingProps & {
  action: (
    previous: DocumentationFormState,
    formData: FormData
  ) => Promise<DocumentationFormState>;
  submitLabel: string;
  pendingLabel: string;
  /** Where Cancel leads: the page being edited, or the list. */
  cancelHref: string;
  folders?: { id: string; name: string }[];
  folderId?: string;
  page?: {
    id: string;
    version: string;
    title: string;
    content: string;
  };
};

export default function DocumentationForm({
  action,
  submitLabel,
  pendingLabel,
  cancelHref,
  folders,
  folderId,
  page,
  ...sharing
}: DocumentationFormProps) {
  const [state, formAction] = useActionState(action, null);
  // Both held here rather than left to the inputs: React resets a form after
  // its action runs, and a rejected save must not wipe what was written.
  const [title, setTitle] = useState(page?.title ?? "");
  const [location, setLocation] = useState(folderId ?? "");
  const [content, setContent] = useState(page?.content ?? "");

  return (
    <ClickToSubmitForm
      action={formAction}
      className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-6"
    >
      {page ? <input type="hidden" name="id" value={page.id} /> : null}
      {page && <input type="hidden" name="version" value={page.version} />}
      <input type="hidden" name="content" value={content} />

      <div className="grid gap-5">
        {folders && <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">Folder
          <select name="folderId" value={location} onChange={e => setLocation(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="">My documents</option>
            {folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
          </select>
        </label>}
        <label className="grid gap-2">
          <span className="text-sm font-medium text-slate-700">Heading</span>
          <input
            name="title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={191}
            placeholder="Document title"
            className="rounded-md border border-slate-300 px-3 py-2 text-base font-medium outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
          />
        </label>

        <div className="grid gap-2">
          <span className="text-sm font-medium text-slate-700">Content</span>
          <RichTextEditor initialData={page?.content ?? ""} onChange={setContent} />
          <span className="text-xs text-slate-500">
            Use the image button, or paste or drop images in. PNG, JPEG, GIF or
            WebP, up to {formatFileSize(MAX_IMAGE_BYTES)} each.
          </span>
        </div>

        <DocumentSharing {...sharing} />

        {state?.error ? (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {state.error}
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2 max-sm:[&>*]:min-h-11 max-sm:[&>*]:px-3">
        <Link
          href={cancelHref}
          className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Cancel
        </Link>
        <SubmitButton
          pendingLabel={pendingLabel}
          className="rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:hover:bg-slate-950"
        >
          {submitLabel}
        </SubmitButton>
      </div>
    </ClickToSubmitForm>
  );
}
