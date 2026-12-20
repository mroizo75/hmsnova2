import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { fetchDrawingDetail } from "@/server/queries/drawing.queries";
import { DrawingDetailContent } from "@/features/drawings/components/drawing-detail-content";

export default async function ProjectDrawingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; drawingId: string }>;
  searchParams: Promise<{ revisionId?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const { id, drawingId } = await params;
  const { revisionId } = await searchParams;
  const drawing = await fetchDrawingDetail(id, drawingId, revisionId);
  if (!drawing) notFound();

  return (
    <div className="space-y-4">
      <Button variant="ghost" asChild>
        <Link href={`/dashboard/projects/${id}`}>Tilbake til prosjektet</Link>
      </Button>
      <DrawingDetailContent drawing={drawing} />
    </div>
  );
}
