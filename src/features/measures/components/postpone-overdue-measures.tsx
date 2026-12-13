"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { postponeOverdueMeasures } from "@/server/actions/measure.actions";

interface PostponeOverdueMeasuresProps {
  count: number;
  source?: string;
}

export function PostponeOverdueMeasures({ count, source }: PostponeOverdueMeasuresProps) {
  const t = useTranslations("dashboardActionsPage");
  const router = useRouter();
  const { toast } = useToast();
  const [years, setYears] = useState<1 | 2 | null>(null);
  const [loading, setLoading] = useState(false);

  if (count === 0) return null;

  async function confirm() {
    if (years === null) return;
    const selectedYears = years;
    setLoading(true);
    try {
      const result = await postponeOverdueMeasures({ years: selectedYears, source });
      if (!result.success) {
        toast({
          variant: "destructive",
          title: t("followUp.postponeError"),
          description: result.error,
        });
        return;
      }
      toast({
        title:
          result.count === 0
            ? t("followUp.postponeNone")
            : t("followUp.postponeDone", { count: result.count, years: selectedYears }),
      });
      setYears(null);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="bg-transparent"
          disabled={loading}
          onClick={() => setYears(1)}
        >
          <CalendarClock className="mr-2 h-4 w-4" />
          {loading ? t("followUp.postponeWorking") : t("followUp.postponeOne")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="bg-transparent"
          disabled={loading}
          onClick={() => setYears(2)}
        >
          <CalendarClock className="mr-2 h-4 w-4" />
          {t("followUp.postponeTwo")}
        </Button>
      </div>

      <AlertDialog open={years !== null} onOpenChange={(open) => { if (!open && !loading) setYears(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {years ? t("followUp.postponeTitle", { years }) : t("followUp.postponeOne")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {years ? t("followUp.postponeDescription", { count, years }) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>{t("followUp.postponeCancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={loading} onClick={(event) => { event.preventDefault(); void confirm(); }}>
              {loading ? t("followUp.postponeWorking") : t("followUp.postponeConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
