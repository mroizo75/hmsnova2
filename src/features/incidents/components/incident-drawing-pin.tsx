import Link from "next/link";

export function IncidentDrawingPin({
  previewUrl,
  x,
  y,
  drawingNumber,
  title,
  projectId,
  drawingId,
}: {
  previewUrl: string | null;
  x: number;
  y: number;
  drawingNumber: string;
  title: string;
  projectId: string;
  drawingId: string;
}) {
  return (
    <section className="rounded-2xl border p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-semibold">
          Tegning {drawingNumber} · {title}
        </h2>
        <Link
          href={`/dashboard/projects/${projectId}/drawings/${drawingId}`}
          className="text-sm text-primary underline-offset-2 hover:underline"
        >
          Åpne tegning
        </Link>
      </div>
      {previewUrl ? (
        <div className="relative overflow-hidden rounded-xl border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt={`Tegning ${drawingNumber}`} className="block w-full" />
          <span
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600"
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            title="Merket sted"
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Merket er lagret, men visningsbildet mangler.</p>
      )}
    </section>
  );
}
