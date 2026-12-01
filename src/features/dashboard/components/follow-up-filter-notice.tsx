import Link from "next/link";

interface FollowUpFilterNoticeProps {
  message: string;
  clearHref: string;
  clearLabel: string;
}

export function FollowUpFilterNotice({ message, clearHref, clearLabel }: FollowUpFilterNoticeProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <span>{message}</span>
      <Link href={clearHref} className="font-medium underline underline-offset-2">
        {clearLabel}
      </Link>
    </div>
  );
}
