type Role = "Owner" | "Read" | "Write";

const styles = {
  Owner: "bg-slate-100 text-slate-800",
  Read: "bg-blue-50 text-blue-800",
  Write: "bg-emerald-50 text-emerald-800",
};

export default function PermissionBadge({ role }: { role: Role }) {
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2 py-1 text-xs font-medium ${styles[role]}`}>
      {role === "Owner" ? "Owner" : role === "Write" ? "Read and write" : "Read only"}
    </span>
  );
}
