import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { nb } from "date-fns/locale";
import { Heart } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

/** AML § 4-3: kartlegging av psykososialt arbeidsmiljø. Svaret lagres uten navn. */
export default async function EmployeeWellbeingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId || !session.user.id) {
    redirect("/login");
  }

  const assignments = await prisma.wellbeingRoundRecipient.findMany({
    where: {
      userId: session.user.id,
      round: { tenantId: session.user.tenantId, status: "ACTIVE" },
    },
    include: {
      round: {
        select: {
          id: true,
          title: true,
          dueDate: true,
          formTemplateId: true,
          formTemplate: { select: { title: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const waiting = assignments.filter((item) => item.status === "PENDING");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Heart className="h-7 w-7 text-rose-600" />
          Psykososialt arbeidsmiljø
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Svar på kartleggingen bedriften har sendt deg. Svaret lagres uten navn.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Til deg</CardTitle>
          <CardDescription>
            At du har svart, vises for den som sendte kartleggingen. Selve svaret er anonymt.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {waiting.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ingen kartlegging venter på deg.</p>
          ) : (
            <ul className="divide-y">
              {waiting.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">{item.round.title}</p>
                    <p className="text-sm text-muted-foreground">{item.round.formTemplate.title}</p>
                    {item.round.dueDate && (
                      <p className="text-xs text-muted-foreground">
                        Svar innen {format(item.round.dueDate, "d. MMM yyyy", { locale: nb })}
                      </p>
                    )}
                  </div>
                  <Button asChild>
                    <Link
                      href={`/ansatt/psykososialt/${item.round.formTemplateId}/fill?runde=${item.round.id}`}
                    >
                      Svar
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
