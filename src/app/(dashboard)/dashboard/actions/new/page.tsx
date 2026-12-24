import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { MeasureForm } from "@/features/measures/components/measure-form";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface NewActionPageProps {
  searchParams: Promise<{ fireDrillId?: string; projectId?: string }>;
}

export default async function NewActionPage({ searchParams }: NewActionPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !session.user.tenantId) {
    redirect("/login");
  }

  const tenantId = session.user.tenantId;
  const { fireDrillId, projectId } = await searchParams;

  const fireDrill = fireDrillId
    ? await prisma.fireDrill.findFirst({
        where: { id: fireDrillId, tenantId },
        select: { id: true, title: true },
      })
    : null;

  const tenantUsers = await prisma.user.findMany({
    where: { tenants: { some: { tenantId } } },
    select: { id: true, name: true, email: true },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Nytt tiltak</h1>
          <p className="text-muted-foreground">
            {fireDrill
              ? `Tiltak etter brannøvelse: ${fireDrill.title}`
              : "Registrer korrigerende eller forebyggende tiltak."}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/actions">Tilbake til tiltak</Link>
        </Button>
      </div>
      <MeasureForm
        tenantId={tenantId}
        projectId={projectId}
        fireDrillId={fireDrill?.id}
        users={tenantUsers}
      />
    </div>
  );
}
