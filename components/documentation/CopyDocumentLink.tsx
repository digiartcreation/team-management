"use client";

import { useState } from "react";

export default function CopyDocumentLink({ id, isPublic }: { id: string; isPublic: boolean }) {
  const [copied, setCopied] = useState(false);
  const path = isPublic ? `/share/docs/${id}` : `/documentation/${id}`;

  async function copy() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy document link", url);
    }
  }

  return (
    <>
      {isPublic && (
        <a href={path} target="_blank" rel="noreferrer"
          className="rounded-md px-3 py-2 text-sm font-medium text-purple-700 hover:bg-purple-50">
          Preview public view
        </a>
      )}
      <button type="button" onClick={copy} aria-live="polite"
        className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        {copied ? "Link copied" : isPublic ? "Copy public link" : "Copy link"}
      </button>
    </>
  );
}
