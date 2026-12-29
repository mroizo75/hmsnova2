import { Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireCorporateGroupContext } from "@/lib/corporate-group-context";
import { listGroupUsers } from "@/server/actions/corporate-group.actions";
import { KonsernUserManagement } from "./user-management";

export default async function CorporateGroupUsersPage() {
  const context = await requireCorporateGroupContext();
  const [users, group] = await Promise.all([
    listGroupUsers(),
    prisma.corporateGroup.findUnique({
      where: { id: context.groupId },
      select: { kind: true },
    }),
  ]);
  const isConsultantFirm = group?.kind === "CONSULTANT";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {isConsultantFirm ? "Konsulenter i firmaet" : "Konsern-brukere"}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {isConsultantFirm
            ? `Konsulenter som legges til her får samme kundetilgang som firmaet allerede har. ${users.length} konsulent${users.length !== 1 ? "er" : ""} registrert.`
            : `Personer som legges til her får konsern-tilgang. ${users.length} bruker${users.length !== 1 ? "e" : ""} registrert.`}
        </p>
      </div>

      {users.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="h-12 w-12 text-gray-300" />
            <p className="mt-4 text-sm text-gray-500">Ingen konsern-brukere registrert.</p>
          </CardContent>
        </Card>
      ) : null}

      <KonsernUserManagement
        isConsultantFirm={isConsultantFirm}
        initialUsers={users.map((gu) => ({
          id: gu.id,
          userId: gu.userId,
          role: gu.role,
          name: gu.user.name ?? "Ukjent",
          email: gu.user.email,
        }))}
      />
    </div>
  );
}
