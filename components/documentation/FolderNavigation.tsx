import Link from "next/link";
import { folderPath, folderUrl, type Collection, type Folder } from "@/lib/documentFolders";
import FormDialog from "@/components/ui/FormDialog";
import { EntryLabel } from "@/components/ui/ExpandableEntry";
import { saveFolder, deleteFolder } from "@/app/documentation/actions";

export function Breadcrumbs({ folders, folderId, tab }: {
  folders: Folder[]; folderId: string | null; tab: Collection;
}) {
  return (
    <nav aria-label="Document path" className="flex min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap text-sm font-medium text-slate-600 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <Link href={folderUrl(tab)} className="shrink-0 rounded-md px-2 py-1.5 hover:bg-purple-50 hover:text-purple-800">
        <span className="sm:hidden">{tab === "mine" ? "My docs" : "Shared"}</span>
        <span className="hidden sm:inline">{tab === "mine" ? "My documents" : "Shared with me"}</span>
      </Link>
      {folderPath(folders, folderId).map(folder => (
        <span key={folder.id} className="flex shrink-0 items-center gap-1.5">
          <svg aria-hidden className="size-3.5 text-slate-400" viewBox="0 0 16 16" fill="currentColor"><path d="m5 3 5 5-5 5V3Z" /></svg>
          <Link href={folderUrl(tab, folder.id)} title={folder.name} className="max-w-[45vw] truncate rounded-md px-2 py-1.5 text-purple-800 hover:bg-purple-50 sm:max-w-64">{folder.name}</Link>
        </span>
      ))}
    </nav>
  );
}

export function FolderDialog({ parentId, folder }: { parentId: string | null; folder?: Folder }) {
  const label = folder ? "Rename folder" : parentId ? "New subfolder" : "New folder";
  return (
    <FormDialog title={label} trigger={folder ? "Rename" : label}
      className={folder ? "inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm hover:border-purple-200 hover:bg-purple-50 hover:text-purple-800" : undefined}
      submit={folder ? "Save changes" : "Create folder"} action={saveFolder}>
      <input type="hidden" name="parentId" value={parentId ?? ""} />
      {folder && <input type="hidden" name="id" value={folder.id} />}
      <label className="grid gap-2 text-sm font-medium text-slate-700">Folder name
        <input name="name" defaultValue={folder?.name} maxLength={100} required className="rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <p className="text-sm text-slate-500">People who receive a shared document can see its folder path. Each document keeps its own sharing settings.</p>
    </FormDialog>
  );
}

export function FolderNavigation({ tab, folders, current }: {
  tab: Collection; folders: Folder[]; current?: Folder;
}) {
  const children = folders.filter(f => f.parentId === (current?.id ?? null));
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs tab={tab} folders={folders} folderId={current?.id ?? null} />
        {current && tab === "mine" && <div className="flex gap-4">
          <FolderDialog parentId={current.parentId} folder={current} />
          <FormDialog title="Delete folder?" trigger="Delete folder" submit="Delete folder" action={deleteFolder}
            className="text-sm font-medium text-red-700 hover:underline">
            <input type="hidden" name="id" value={current.id} />
            <p className="break-words text-sm">Delete “{current.name}”? Only empty folders can be deleted.</p>
          </FormDialog>
        </div>}
      </div>
      {!!children.length && <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-3 xl:grid-cols-3">
        {children.map(folder => (
          <Link key={folder.id} prefetch={false} href={folderUrl(tab, folder.id)}
            className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm hover:border-purple-300 hover:text-purple-800 md:rounded-xl md:py-4">
            <span className="contents md:hidden">
              <EntryLabel name={folder.name} title={folder.name} badge="Folder" />
            </span>
            <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="hidden size-6 shrink-0 text-purple-600 md:block">
              <path d="M2 6a2 2 0 0 1 2-2h5l2.5 3H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/>
            </svg>
            <span className="hidden flex-1 [overflow-wrap:anywhere] md:block">{folder.name}</span>
            <span aria-hidden className="hidden text-xl font-normal text-slate-400 md:block">›</span>
          </Link>
        ))}
      </div>}
    </section>
  );
}
