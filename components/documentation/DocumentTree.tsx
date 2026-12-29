import Link from "next/link";
import type { Collection, Folder } from "@/lib/documentFolders";

type Entry = { id: string; title: string; folderId: string | null };

function PageLink({ entry, activeId }: { entry: Entry; activeId: string }) {
  return (
    <Link
      href={`/documentation/${entry.id}?workspace=1`}
      prefetch={false}
      aria-current={entry.id === activeId ? "page" : undefined}
      className={`block min-h-9 rounded-md px-3 py-2 text-sm leading-5 transition [overflow-wrap:anywhere] ${
        entry.id === activeId
          ? "bg-purple-50 font-semibold text-purple-800 ring-1 ring-inset ring-purple-100"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
      }`}
    >
      {entry.title}
    </Link>
  );
}

function FolderBranch({
  folder,
  folders,
  entries,
  activeId,
}: {
  folder: Folder;
  folders: Folder[];
  entries: Entry[];
  activeId: string;
}) {
  const children = folders.filter(item => item.parentId === folder.id);
  const pages = entries.filter(item => item.folderId === folder.id);
  const containsActive = pages.some(page => page.id === activeId) || children.some(child =>
    entries.some(page => page.id === activeId && page.folderId && isWithin(child.id, page.folderId, folders))
  );
  return (
    <li>
      <details open={containsActive} className="group/folder">
        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md px-2 text-sm font-medium text-slate-700 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <svg aria-hidden className="size-3.5 shrink-0 text-slate-400 transition group-open/folder:rotate-90" viewBox="0 0 16 16" fill="currentColor"><path d="m5 3 5 5-5 5V3Z" /></svg>
          <svg aria-hidden className="size-4 shrink-0 text-purple-600" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h5l2 2H19a2 2 0 0 1 2 2v9.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-12Z" /></svg>
          <span className="min-w-0 flex-1 truncate">{folder.name}</span>
        </summary>
        <ul className="ml-3 border-l border-slate-200 pl-2">
          {pages.map(page => <li key={page.id}><PageLink entry={page} activeId={activeId} /></li>)}
          {children.map(child => <FolderBranch key={child.id} folder={child} folders={folders} entries={entries} activeId={activeId} />)}
        </ul>
      </details>
    </li>
  );
}

function isWithin(folderId: string, targetId: string, folders: Folder[]) {
  const byId = new Map(folders.map(folder => [folder.id, folder]));
  let current = byId.get(targetId);
  while (current) {
    if (current.id === folderId) return true;
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return false;
}

export default function DocumentTree({
  tab,
  folders,
  entries,
  activeId,
}: {
  tab: Collection;
  folders: Folder[];
  entries: Entry[];
  activeId: string;
}) {
  const roots = folders.filter(folder => !folder.parentId || !folders.some(item => item.id === folder.parentId));
  const rootPages = entries.filter(entry => !entry.folderId);
  return (
    <details className="group/docnav lg:contents">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm lg:hidden [&::-webkit-details-marker]:hidden">
        Browse documents
        <svg aria-hidden className="size-4 text-slate-400 transition group-open/docnav:rotate-180" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m5 7 5 5 5-5" /></svg>
      </summary>
      <nav aria-label="Document navigation" className="mt-2 hidden min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm group-open/docnav:block lg:sticky lg:top-6 lg:mt-0 lg:block">
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tab === "mine" ? "My documents" : "Shared with me"}</p>
          <span className="text-xs tabular-nums text-slate-400">{entries.length}</span>
        </div>
        <ul className="max-h-[65svh] space-y-0.5 overflow-y-auto overscroll-contain lg:max-h-[calc(100svh-12rem)]">
          {rootPages.map(page => <li key={page.id}><PageLink entry={page} activeId={activeId} /></li>)}
          {roots.map(folder => <FolderBranch key={folder.id} folder={folder} folders={folders} entries={entries} activeId={activeId} />)}
        </ul>
      </nav>
    </details>
  );
}
