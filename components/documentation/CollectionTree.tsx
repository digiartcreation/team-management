"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Collection, Folder } from "@/lib/documentFolders";

type Entry = { id: string; title: string; folderId: string | null };

function collectionFolderUrl(tab: Collection, id: string) {
  return `/documentation?tab=${tab}&folder=${encodeURIComponent(id)}`;
}

function DocumentLink({ entry, tab, activeId }: { entry: Entry; tab: Collection; activeId?: string }) {
  return <li>
    <Link href={`/documentation/${entry.id}?workspace=1&tab=${tab}`} prefetch={false}
      aria-current={entry.id === activeId ? "page" : undefined}
      className={`block min-h-9 rounded-md px-3 py-2 text-sm leading-5 [overflow-wrap:anywhere] ${entry.id === activeId
        ? "bg-purple-50 font-semibold text-purple-800 ring-1 ring-inset ring-purple-100"
        : "text-slate-600 hover:bg-slate-50 hover:text-purple-800"}`}>
      {entry.title}
    </Link>
  </li>;
}

function FolderBranch({ folder, folders, entries, tab, activeId, activeFolderId }: {
  folder: Folder; folders: Folder[]; entries: Entry[]; tab: Collection; activeId?: string; activeFolderId: string | null;
}) {
  const children = folders.filter(item => item.parentId === folder.id);
  const pages = entries.filter(item => item.folderId === folder.id);
  const expanded = folder.id === activeFolderId || isAncestor(folder.id, activeFolderId, folders);
  const [open, setOpen] = useState(expanded);
  useEffect(() => { if (expanded) setOpen(true); }, [expanded]);
  return <li>
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center">
      <button type="button" aria-label={`${open ? "Collapse" : "Expand"} ${folder.name}`} aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="col-start-1 row-start-1 flex size-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500">
        <svg aria-hidden className={`size-4 transition-transform ${open ? "rotate-90" : ""}`} viewBox="0 0 16 16" fill="currentColor"><path d="m5 3 5 5-5 5V3Z" /></svg>
      </button>
      <Link href={collectionFolderUrl(tab, folder.id)} aria-current={folder.id === activeFolderId ? "page" : undefined}
        className={`col-start-2 row-start-1 flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500 ${folder.id === activeFolderId ? "bg-purple-50 text-purple-800" : "text-slate-700 hover:bg-slate-50 hover:text-purple-800"}`}>
        <svg aria-hidden className="size-4 shrink-0 text-purple-600" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h5l2 2H19a2 2 0 0 1 2 2v9.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-12Z" /></svg>
        <span className="min-w-0 flex-1">{folder.name}</span>
      </Link>
    </div>
    {open && <ul className="ml-[1.375rem] space-y-0.5 border-l border-slate-200 py-1 pl-3">
          {pages.map(entry => <DocumentLink key={entry.id} entry={entry} tab={tab} activeId={activeId} />)}
          {children.map(child => <FolderBranch key={child.id} folder={child} folders={folders} entries={entries} tab={tab} activeId={activeId} activeFolderId={activeFolderId} />)}
    </ul>}
  </li>;
}

function isAncestor(folderId: string, activeFolderId: string | null, folders: Folder[]) {
  const byId = new Map(folders.map(folder => [folder.id, folder]));
  let current = activeFolderId ? byId.get(activeFolderId) : undefined;
  while (current?.parentId) {
    if (current.parentId === folderId) return true;
    current = byId.get(current.parentId);
  }
  return false;
}

function TreeContents({ tab, folders, entries, activeId, activeFolderId }: {
  tab: Collection; folders: Folder[]; entries: Entry[]; activeId?: string; activeFolderId: string | null;
}) {
  const roots = folders.filter(folder => !folder.parentId || !folders.some(item => item.id === folder.parentId));
  return <>
    <div className="mb-2 flex items-center justify-between px-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tab === "mine" ? "My documents" : "Shared with me"}</p>
      <span className="text-xs tabular-nums text-slate-400">{entries.length}</span>
    </div>
    <div className="max-h-[65svh] overflow-y-auto overscroll-contain lg:max-h-[calc(100svh-12rem)]">
      <ul className="space-y-0.5">
        {entries.filter(entry => !entry.folderId).map(entry => <DocumentLink key={entry.id} entry={entry} tab={tab} activeId={activeId} />)}
        {roots.map(folder => <FolderBranch key={folder.id} folder={folder} folders={folders} entries={entries} tab={tab} activeId={activeId} activeFolderId={activeFolderId} />)}
      </ul>
    </div>
  </>;
}

export default function CollectionTree({ tab, folders, entries, activeId, activeFolderId }: {
  tab: Collection; folders: Folder[]; entries: Entry[]; activeId?: string; activeFolderId: string | null;
}) {
  const content = <TreeContents tab={tab} folders={folders} entries={entries} activeId={activeId} activeFolderId={activeFolderId} />;
  return <div className="min-w-0">
    <aside aria-label="Document tree" className="hidden min-w-0 self-start rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-6 lg:block">
      {content}
    </aside>
    <details className="group/collection-tree relative z-30 lg:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <svg aria-hidden className="size-4 shrink-0 text-purple-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 5h16M4 12h16M4 19h16" /><circle cx="8" cy="5" r="1" fill="currentColor"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="19" r="1" fill="currentColor"/></svg>
          <span>Browse folders and documents</span>
        </span>
        <svg aria-hidden className="size-4 text-slate-400 transition group-open/collection-tree:rotate-180" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m5 7 5 5 5-5" /></svg>
      </summary>
      <aside aria-label="Document tree" className="absolute inset-x-0 top-full mt-2 max-h-[min(65svh,28rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl ring-1 ring-slate-900/5">{content}</aside>
    </details>
  </div>;
}
