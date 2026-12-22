"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import {
  grantConsultantAccessAsStaff,
  listApprovedConsultantsForStaff,
} from "@/server/actions/consultant-access.actions";

type ConsultantOption = {
  userId: string;
  name: string | null;
  email: string;
  groupName: string;
  groupRole: string;
};

export function AdminConsultantAccessCard({ tenantId }: { tenantId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [consultants, setConsultants] = useState<ConsultantOption[]>([]);
  const [consultantUserId, setConsultantUserId] = useState("");
  const [role, setRole] = useState<"HMS" | "HMS_KOORDINATOR">("HMS");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    listApprovedConsultantsForStaff().then(setConsultants).catch(() => setConsultants([]));
  }, []);

  const grant = () => {
    startTransition(async () => {
      const result = await grantConsultantAccessAsStaff({
        tenantId,
        consultantUserId,
        role,
      });
      if (result.success === false) {
        toast({
          variant: "destructive",
          title: "Kunne ikke gi tilgang",
          description: result.error,
        });
        return;
      }
      toast({ title: "Konsulenten har fått HMS-tilgang" });
      setConsultantUserId("");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>HMS-konsulent</CardTitle>
        <CardDescription>
          Gi en godkjent konsulent HMS-tilgang til denne bedriften. Kunden varsles på e-post.
          Konsulenten får ikke administratorrolle.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {consultants.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Ingen konsulenter er registrert.{" "}
            <Link href="/admin/konsulenter" className="underline">
              Registrer konsulent
            </Link>
          </p>
        ) : (
        <div className="space-y-1.5">
          <Label>Konsulent</Label>
          <Select value={consultantUserId} onValueChange={setConsultantUserId}>
            <SelectTrigger>
              <SelectValue placeholder="Velg konsulent" />
            </SelectTrigger>
            <SelectContent>
              {consultants.map((consultant) => (
                <SelectItem key={consultant.userId} value={consultant.userId}>
                  {(consultant.name || consultant.email) + " · " + consultant.groupName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        )}
        <div className="space-y-1.5">
          <Label>Rolle</Label>
          <Select value={role} onValueChange={(value) => setRole(value as "HMS" | "HMS_KOORDINATOR")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="HMS">HMS-ansvarlig</SelectItem>
              <SelectItem value="HMS_KOORDINATOR">HMS-koordinator</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="button" onClick={grant} disabled={pending || !consultantUserId}>
          {pending ? "Lagrer..." : "Gi HMS-tilgang"}
        </Button>
      </CardContent>
    </Card>
  );
}
