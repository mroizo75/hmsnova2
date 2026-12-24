import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { Plus, Library } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/server-action";
import { getPermissions } from "@/lib/permissions";
import { helpContent } from "@/lib/help-content";
import { listRoutineUploadedDocumentsForDashboard } from "@/server/actions/routine-upload.actions";
import { RoutineUploadsSection } from "@/features/routines/components/routine-uploads-section";
import { PageHelpDialog } from "@/components/dashboard/page-help-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTranslations } from "next-intl/server";
import { fetchRoutines, fetchRegulatoryRoutineSuggestions } from "@/server/queries/routine.queries";
import { createBlankRoutine, listRoutineFolders } from "@/server/actions/routine.actions";
import { RoutinesListContent } from "@/features/routines/components/routines-list-content";
import { RegulatoryRoutinesSection } from "@/features/routines/components/regulatory-routines-section";

export default async function RutinerPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; mappe?: string; avdeling?: string }>;
}) {
  const t = await getTranslations("dashboardRoutinesPage");
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  const params = await searchParams;
  const query = params.q?.trim() || undefined;
  const activeFolderId = params.mappe?.trim() || undefined;
  const activeDepartmentId = params.avdeling?.trim() || undefined;

  const [initialRoutines, user, uploadsResult, routineSuggestions, foldersResult, departments] = await Promise.all([
    fetchRoutines(query),
    getCurrentUser(),
    listRoutineUploadedDocumentsForDashboard(),
    fetchRegulatoryRoutineSuggestions(),
    listRoutineFolders(),
    prisma.department.findMany({
      where: { tenantId: session.user.tenantId, isActive: true },
      select: { id: true, name: true, parentId: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  if (!initialRoutines) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("loadFailed")}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const membership = user?.tenants.at(0);
  const routinePerms = membership ? getPermissions(membership.role, membership.extraRoles) : null;
  const serializedUploads =
    uploadsResult.success === true
      ? uploadsResult.data.map((u) => ({
          id: u.id,
          title: u.title,
          description: u.description,
          documentType: u.documentType,
          originalFileName: u.originalFileName,
          fileKey: u.fileKey,
          mime: u.mime,
          createdAt: u.createdAt.toISOString(),
          createdById: u.createdById,
        }))
      : [];

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-2">
          <div>
            <h1 className="text-3xl font-bold">{t("title")}</h1>
            <p className="text-muted-foreground mt-1">{t("description")}</p>
          </div>
          <PageHelpDialog content={helpContent.routines} />
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/rutiner/maler">
            <Button variant="outline">
              <Library className="h-4 w-4 mr-2" />
              {t("actions.templateLibrary")}
            </Button>
          </Link>
          <Link href="/dashboard/rutiner/maler">
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              {t("actions.createFromTemplate")}
            </Button>
          </Link>
          {routinePerms?.canCreateRoutines ? (
            <form
              action={async () => {
                "use server";
                const created = await createBlankRoutine();
                if (created.success) {
                  redirect(`/dashboard/rutiner/${created.data.id}/edit`);
                }
              }}
            >
              <Button type="submit">
                <Plus className="mr-2 h-4 w-4" />
                Ny rutine
              </Button>
            </form>
          ) : null}
        </div>
      </div>

      {routinePerms?.canCreateRoutines && routineSuggestions.length > 0 && (
        <RegulatoryRoutinesSection initialSuggestions={routineSuggestions} />
      )}

      <RoutinesListContent
        initialData={initialRoutines}
        folders={foldersResult.success ? foldersResult.data : []}
        departments={departments}
        activeFolderId={activeFolderId}
        activeDepartmentId={activeDepartmentId}
        routinePerms={routinePerms ? { canCreateRoutines: routinePerms.canCreateRoutines, canManageRoutines: routinePerms.canManageRoutines } : null}
        query={query}
        hasRegulatorySuggestions={routineSuggestions.length > 0}
      />

      {user && routinePerms && uploadsResult.success === true && (
        <RoutineUploadsSection
          uploads={serializedUploads}
          currentUserId={user.id}
          canCreate={routinePerms.canCreateRoutines}
          canManageAny={routinePerms.canManageRoutines}
        />
      )}
      {uploadsResult.success === false && (
        <Card>
          <CardHeader>
            <CardTitle>Opplastede rutiner</CardTitle>
            <CardDescription className="text-destructive">{uploadsResult.error}</CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
