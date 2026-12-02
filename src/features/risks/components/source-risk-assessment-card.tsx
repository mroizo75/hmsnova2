"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  addSourceToRiskAssessment,
  listSourceRiskLinks,
  type RiskSourceType,
  type SourceRiskLink,
} from "@/server/actions/risk-source.actions";

interface SourceRiskAssessmentCardProps {
  sourceType: RiskSourceType;
  sourceId: string;
  heading: string;
  description: string;
}

export function SourceRiskAssessmentCard({
  sourceType,
  sourceId,
  heading,
  description,
}: SourceRiskAssessmentCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [links, setLinks] = useState<SourceRiskLink[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void listSourceRiskLinks({ sourceType, sourceId }).then((result) => {
      if (!active) return;
      setLinks(result.success ? result.data : []);
      setCanCreate(result.success ? result.canCreate : false);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [sourceType, sourceId]);

  const handleAdd = async () => {
    setSaving(true);
    try {
      const result = await addSourceToRiskAssessment({ sourceType, sourceId });
      if (!result.success) {
        toast({
          variant: "destructive",
          title: "Kunne ikke legge inn i risikovurderingen",
          description: result.error,
        });
        return;
      }
      toast({
        title: result.data.created ? "Lagt inn i risikovurderingen" : "Finnes allerede i risikovurderingen",
        description: "Punktet ligger i årets risikovurdering.",
      });
      router.refresh();
      const refreshed = await listSourceRiskLinks({ sourceType, sourceId });
      if (refreshed.success) {
        setLinks(refreshed.data);
        setCanCreate(refreshed.canCreate);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Shield className="h-4 w-4" />
          {heading}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Henter koblinger...
          </p>
        ) : null}
        {links.map((link) => (
          <Link
            key={link.riskId}
            href={`/dashboard/risks/${link.riskId}`}
            className="block rounded-md border px-3 py-2 text-sm hover:bg-muted/40"
          >
            <span className="font-medium">{link.title}</span>
            {link.assessmentTitle ? (
              <span className="mt-1 block text-xs text-muted-foreground">{link.assessmentTitle}</span>
            ) : null}
          </Link>
        ))}
        {!loading && links.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen risikovurdering er koblet ennå.</p>
        ) : null}
        {!loading && links.length === 0 && canCreate ? (
          <Button type="button" onClick={() => void handleAdd()} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Legger inn...
              </>
            ) : (
              "Legg i årets risikovurdering"
            )}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
