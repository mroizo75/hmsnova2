import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { WellbeingFillView } from "@/features/wellbeing/components/wellbeing-fill-view";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ formId: string }>;
  searchParams: Promise<{ runde?: string }>;
}

export default async function WellbeingFillPage({ params, searchParams }: PageProps) {
  const { formId } = await params;
  const { runde } = await searchParams;
  const session = await getServerSession(authOptions);

  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  return (
    <WellbeingFillView
      formId={formId}
      tenantId={session.user.tenantId}
      userId={session.user.id}
      roundId={runde}
      returnUrl="/dashboard/wellbeing"
    />
  );
}
