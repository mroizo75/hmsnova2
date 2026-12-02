"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Edit, TrendingUp, ListTodo, User, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { GoalProgressCard } from "@/features/goals/components/goal-progress-card";
import { MeasurementForm } from "@/features/goals/components/measurement-form";
import { MeasurementList } from "@/features/goals/components/measurement-list";
import {
  getCategoryLabel,
  getCategoryColor,
  getStatusLabel,
  getStatusColor,
  displayGoalStatus,
} from "@/features/goals/schemas/goal.schema";
import { fetchGoalDetail } from "@/server/queries/goal.queries";
import { SourceRiskAssessmentCard } from "@/features/risks/components/source-risk-assessment-card";

type GoalDetailData = NonNullable<Awaited<ReturnType<typeof fetchGoalDetail>>>;

interface GoalDetailContentProps {
  initialData: GoalDetailData;
  currentUserId: string;
}

export function GoalDetailContent({ initialData, currentUserId }: GoalDetailContentProps) {
  const { data } = useQuery({
    queryKey: ["goals", initialData.goal.id],
    queryFn: () => fetchGoalDetail(initialData.goal.id),
    initialData,
  });

  if (!data) return null;

  const { goal, owner } = data;
  const categoryLabel = getCategoryLabel(goal.category);
  const categoryColor = getCategoryColor(goal.category);
  const shownStatus = displayGoalStatus(
    goal.status,
    goal.currentValue,
    goal.targetValue,
    goal.baseline
  );
  const statusLabel = getStatusLabel(shownStatus);
  const statusColor = getStatusColor(shownStatus);

  return (
    <>
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">{goal.title}</h1>
            <Badge className={categoryColor}>{categoryLabel}</Badge>
            <Badge className={statusColor}>{statusLabel}</Badge>
          </div>
          <p className="text-muted-foreground">
            {goal.description || "Ingen beskrivelse"}
          </p>
        </div>
        <Link href={`/dashboard/goals/${goal.id}/edit`}>
          <Button variant="outline">
            <Edit className="mr-2 h-4 w-4" />
            Rediger
          </Button>
        </Link>
      </div>

      {goal.category === "ENVIRONMENT" ? (
        <SourceRiskAssessmentCard
          sourceType="GOAL"
          sourceId={goal.id}
          heading="Risikovurdering av miljømålet"
          description="Miljømålet kan vurderes som et punkt i årets risikovurdering, jf. ISO 14001 kap. 6.2."
        />
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <GoalProgressCard goal={goal} />

        <Card>
          <CardHeader>
            <CardTitle>Måldetaljer</CardTitle>
            <CardDescription>Informasjon om målet</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Kategori</p>
                <Badge className={categoryColor}>{categoryLabel}</Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge className={statusColor}>{statusLabel}</Badge>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <User className="h-4 w-4" />
                Ansvarlig
              </p>
              <p className="font-medium">{owner?.name || owner?.email || "Ukjent"}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Periode
                </p>
                <p className="font-medium">
                  {goal.year}
                  {goal.quarter && ` Q${goal.quarter}`}
                </p>
              </div>
              {goal.deadline && (
                <div>
                  <p className="text-sm text-muted-foreground">Frist</p>
                  <p className="font-medium">
                    {new Date(goal.deadline).toLocaleDateString("nb-NO")}
                  </p>
                </div>
              )}
            </div>
            {goal.startDate && (
              <div>
                <p className="text-sm text-muted-foreground">Startdato</p>
                <p className="font-medium">
                  {new Date(goal.startDate).toLocaleDateString("nb-NO")}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                KPI-målinger
              </CardTitle>
              <CardDescription>
                ISO 9001 - 9.1: Overvåking og måling
              </CardDescription>
            </div>
            <MeasurementForm
              goalId={goal.id}
              goalTitle={goal.title}
              unit={goal.unit}
              userId={currentUserId}
            />
          </div>
        </CardHeader>
        <CardContent>
          <MeasurementList measurements={goal.measurements} unit={goal.unit} />
        </CardContent>
      </Card>

      {goal.actions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListTodo className="h-5 w-5" />
              Tilknyttede tiltak
            </CardTitle>
            <CardDescription>
              Tiltak som er koblet til dette målet
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {goal.actions.map((action: any) => (
                <Link
                  key={action.id}
                  href="/dashboard/actions"
                  className="block p-3 rounded-lg border hover:bg-accent transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{action.title}</p>
                    <Badge>{action.status}</Badge>
                  </div>
                  {action.description && (
                    <p className="text-sm text-muted-foreground line-clamp-1">
                      {action.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
