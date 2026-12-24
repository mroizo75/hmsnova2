import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createAdminRoutineTemplate,
  listAdminRoutineTemplates,
} from "@/server/actions/admin-template-library.actions";

export default async function AdminRoutineTemplatesPage() {
  const result = await listAdminRoutineTemplates();
  if (!result.success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Rutinemaler</CardTitle>
          <CardDescription>{result.error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  async function createTemplate() {
    "use server";
    const created = await createAdminRoutineTemplate();
    if (!created.success) return;
    redirect(`/admin/malbibliotek/rutiner/${created.data.id}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Rutinemaler</h1>
          <p className="text-muted-foreground">
            Rediger globale rutiner med samme innhold og bilder som i virksomhetene.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/malbibliotek">
            <Button variant="outline" className="bg-transparent">
              Tilbake
            </Button>
          </Link>
          <form action={createTemplate}>
            <Button type="submit">Ny rutinemal</Button>
          </form>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Globale maler</CardTitle>
          <CardDescription>IK-HMS § 5. Malene kopieres inn som digitale rutiner hos kundene.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tittel</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Handling</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.data.map((template) => (
                <TableRow key={template.id}>
                  <TableCell>
                    <div className="font-medium">{template.title}</div>
                    {template.description ? (
                      <div className="text-xs text-muted-foreground line-clamp-2">{template.description}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>{template.category || "-"}</TableCell>
                  <TableCell>
                    <Badge variant={template.isActive ? "default" : "outline"}>
                      {template.isActive ? "Aktiv" : "Inaktiv"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/admin/malbibliotek/rutiner/${template.id}`}>
                      <Button variant="outline" size="sm" className="bg-transparent">
                        Rediger
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
