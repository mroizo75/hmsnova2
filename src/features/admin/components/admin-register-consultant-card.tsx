"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { registerConsultantAsStaff } from "@/server/actions/consultant-access.actions";

export function AdminRegisterConsultantCard() {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [orgNumber, setOrgNumber] = useState("");

  const submit = () => {
    startTransition(async () => {
      const result = await registerConsultantAsStaff({
        name,
        email,
        companyName,
        orgNumber: orgNumber || undefined,
      });
      if (result.success === false) {
        toast({
          variant: "destructive",
          title: "Kunne ikke registrere konsulent",
          description: result.error,
        });
        return;
      }
      toast({ title: "Konsulenten er registrert og får invitasjon på e-post" });
      setName("");
      setEmail("");
      setCompanyName("");
      setOrgNumber("");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registrer nytt konsulentfirma</CardTitle>
        <CardDescription>
          Opprett første konsulent og firmaet. Flere konsulenter i samme firma legges til
          under firmaet nedenfor. Deretter knytter du kundebedriftene firmaet skal ha tilgang til.
          Konsulenten blir ikke administrator hos kunden.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="consultant-name">Navn</Label>
          <Input
            id="consultant-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="consultant-email">E-post</Label>
          <Input
            id="consultant-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={pending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="consultant-company">Konsulentfirma</Label>
          <Input
            id="consultant-company"
            value={companyName}
            onChange={(event) => setCompanyName(event.target.value)}
            disabled={pending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="consultant-org">Org.nr</Label>
          <Input
            id="consultant-org"
            value={orgNumber}
            onChange={(event) => setOrgNumber(event.target.value)}
            disabled={pending}
          />
        </div>
        <div className="sm:col-span-2">
          <Button
            type="button"
            onClick={submit}
            disabled={pending || !name.trim() || !email.trim() || !companyName.trim()}
          >
            {pending ? "Lagrer..." : "Registrer konsulent"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
