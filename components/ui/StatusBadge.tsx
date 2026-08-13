import { statusStyles } from "@/constants/asset-manager";
import { prettyStatus } from "@/lib/utils/formatting";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${
        statusStyles[status] || "bg-zinc-50 text-zinc-700 ring-zinc-200"
      }`}
    >
      {prettyStatus(status)}
    </span>
  );
}
