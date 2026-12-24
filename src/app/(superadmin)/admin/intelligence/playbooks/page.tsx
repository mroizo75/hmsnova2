import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listIndustryPlaybooks } from "@/server/actions/industry-playbook.actions";
import { PlaybookReview } from "@/features/intelligence/components/playbook-review";

export default async function IndustryPlaybooksPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { isSuperAdmin: true },
  });
  if (!user?.isSuperAdmin) redirect("/admin");

  const playbooks = await listIndustryPlaybooks();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/intelligence" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Bransjespillbøker</h1>
          <p className="text-muted-foreground">
            Godkjenn anonymiserte mønstre før de brukes i AI-forslag. Ingen saksinnhold vises her.
          </p>
        </div>
      </div>
      <PlaybookReview
        playbooks={playbooks.map((playbook) => ({
          id: playbook.id,
          industry: playbook.industry,
          patternKey: playbook.patternKey,
          title: playbook.title,
          content: playbook.content,
          status: playbook.status,
          tenantCount: playbook.tenantCount,
          eventCount: playbook.eventCount,
        }))}
      />
    </div>
  );
}
