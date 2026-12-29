import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getServerSession } from "next-auth/next";
import { SjaDetailContent } from "@/features/sja/components/sja-detail-content";
import { SjaSignaturePanel } from "@/components/sja/sja-signature-panel";
import { authOptions } from "@/lib/auth";
import { fetchSjaDetail } from "@/server/queries/sja.queries";

interface EmployeeSjaDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function EmployeeSjaDetailPage({ params }: EmployeeSjaDetailPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const analysis = await fetchSjaDetail(id);
  if (!analysis) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/ansatt/sja" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{analysis.title}</h1>
          <p className="font-mono text-sm text-muted-foreground">{analysis.sjaNummer}</p>
        </div>
      </div>

      <SjaSignaturePanel
        analysisId={analysis.id}
        contentVersion={analysis.contentVersion}
        submittedAt={analysis.submittedAt}
        createdById={analysis.createdById}
        currentUserId={session.user.id}
        canSubmit={Boolean(analysis.canApproveSja)}
        participants={analysis.participantRecords}
      />

      <SjaDetailContent initialData={analysis} history={[]} />
    </div>
  );
}
