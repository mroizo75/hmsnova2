import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AdminRoutineFiguresEditor } from "@/features/admin/components/admin-routine-figures-editor";
import { parseIndustryScope } from "@/lib/industry-scope";
import {
  routineFigures,
  stringArrayToMultiline,
  toStructuredRoutineContent,
} from "@/lib/routine-content-model";
import {
  getAdminRoutineTemplate,
  updateAdminRoutineTemplate,
} from "@/server/actions/admin-template-library.actions";

const LIST_HELPER = "Skriv ett punkt per linje. Tomme linjer ignoreres.";

export default async function AdminRoutineTemplateEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const result = await getAdminRoutineTemplate(id);
  if (!result.success) {
    redirect("/admin/malbibliotek/rutiner");
  }
  const template = result.data;
  const content = toStructuredRoutineContent(template.content);

  async function onSave(formData: FormData) {
    "use server";
    const saved = await updateAdminRoutineTemplate(id, formData);
    if (!saved.success) {
      redirect(`/admin/malbibliotek/rutiner/${id}?error=${encodeURIComponent(saved.error)}`);
    }
    redirect("/admin/malbibliotek/rutiner");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Rediger rutinemal</h1>
          <p className="text-muted-foreground">{template.title}</p>
        </div>
        <Link href="/admin/malbibliotek/rutiner">
          <Button variant="outline" className="bg-transparent">
            Tilbake
          </Button>
        </Link>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <form action={onSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Grunnopplysninger</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Tittel</Label>
              <Input id="title" name="title" defaultValue={template.title} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Beskrivelse</Label>
              <Textarea id="description" name="description" defaultValue={template.description || ""} rows={2} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category">Kategori</Label>
                <Input id="category" name="category" defaultValue={template.category || ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="legalReference">Lovreferanse</Label>
                <Input id="legalReference" name="legalReference" defaultValue={template.legalReference || ""} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="industryScope">Bransje (kommaseparert, f.eks. all eller elektro)</Label>
              <Input
                id="industryScope"
                name="industryScope"
                defaultValue={parseIndustryScope(template.industryScope).join(", ")}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked={template.isActive} />
              Aktiv mal
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rutineinnhold</CardTitle>
            <CardDescription>Samme felt som digitale rutiner i virksomheten.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="content_formaal">Formål</Label>
              <Textarea id="content_formaal" name="content_formaal" rows={3} defaultValue={content.formaal} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_omfang">Omfang</Label>
              <Textarea id="content_omfang" name="content_omfang" rows={3} defaultValue={content.omfang} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_ansvar">Ansvar</Label>
              <p className="text-xs text-muted-foreground">{LIST_HELPER}</p>
              <Textarea id="content_ansvar" name="content_ansvar" rows={4} defaultValue={stringArrayToMultiline(content.ansvar)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_gjennomforing">Gjennomføring</Label>
              <p className="text-xs text-muted-foreground">{LIST_HELPER}</p>
              <Textarea
                id="content_gjennomforing"
                name="content_gjennomforing"
                rows={5}
                defaultValue={stringArrayToMultiline(content.gjennomforing)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_dokumentasjon">Dokumentasjon</Label>
              <p className="text-xs text-muted-foreground">{LIST_HELPER}</p>
              <Textarea
                id="content_dokumentasjon"
                name="content_dokumentasjon"
                rows={4}
                defaultValue={stringArrayToMultiline(content.dokumentasjon)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_avvikOppfolging">Avvik og oppfølging</Label>
              <p className="text-xs text-muted-foreground">{LIST_HELPER}</p>
              <Textarea
                id="content_avvikOppfolging"
                name="content_avvikOppfolging"
                rows={4}
                defaultValue={stringArrayToMultiline(content.avvikOppfolging)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_revisjon">Revisjon</Label>
              <Textarea id="content_revisjon" name="content_revisjon" rows={3} defaultValue={content.revisjon} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content_kilder">Kilder</Label>
              <p className="text-xs text-muted-foreground">{LIST_HELPER}</p>
              <Textarea id="content_kilder" name="content_kilder" rows={4} defaultValue={stringArrayToMultiline(content.kilder)} />
            </div>
          </CardContent>
        </Card>

        <Button type="submit">Lagre mal</Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Bilder i malen</CardTitle>
          <CardDescription>Bildene følger med når virksomheten tar malen i bruk.</CardDescription>
        </CardHeader>
        <CardContent>
          <AdminRoutineFiguresEditor templateId={template.id} initialFigures={routineFigures(template.content)} />
        </CardContent>
      </Card>
    </div>
  );
}
