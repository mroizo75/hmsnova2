"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link2 } from "lucide-react";

export function FikenConnectCard({
  isAdmin,
  configured,
}: {
  isAdmin: boolean;
  configured: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="h-5 w-5" />
          Fiken
        </CardTitle>
        <CardDescription>
          Godkjente timer, prosjekt og varelinjer sendes til Fiken. Du logger inn i Fiken og gir HMS Nova
          tilgang til foretaket. Bare ett regnskapssystem kan være koblet om gangen.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {configured ? (
          <p className="text-sm text-muted-foreground">
            Redirect-adressen som må ligge på Fiken-appen er /api/accounting/fiken/callback på www.hmsnova.no.
          </p>
        ) : (
          <p className="text-sm text-destructive">Fiken client id og secret mangler på serveren.</p>
        )}
        {isAdmin && configured ? (
          <Button asChild>
            <a href="/api/accounting/fiken/start">Koble til Fiken</a>
          </Button>
        ) : (
          <Button disabled>Koble til Fiken</Button>
        )}
      </CardContent>
    </Card>
  );
}
