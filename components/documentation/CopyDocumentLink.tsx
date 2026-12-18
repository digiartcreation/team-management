"use client";

import { useState } from "react";

export default function CopyDocumentLink() {
  const [label, setLabel] = useState("Copy link");

  async function copy() {
    const url = window.location.origin + window.location.pathname;
    try {
      await navigator.clipboard.writeText(url);
      setLabel("Link copied");
      setTimeout(() => setLabel("Copy link"), 2500);
    } catch {
      window.prompt("Copy document link", url);
    }
  }

  return (
    <button type="button" onClick={copy} aria-live="polite"
      className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
      {label}
    </button>
  );
}
