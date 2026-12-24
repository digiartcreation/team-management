export default function TaskReference({ number, epic }: { number: number; epic?: string | null }) {
  return (
    <span className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-medium">
      <span className="font-mono font-semibold text-slate-500">TASK-{number}</span>
      {epic && <span className="rounded bg-purple-50 px-1.5 py-0.5 text-purple-800 [overflow-wrap:anywhere]">
        <span className="sr-only">Epic </span>{epic}
      </span>}
    </span>
  );
}
