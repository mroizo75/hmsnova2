import Link from "next/link";
import type { FormCategory } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { formCategoryHome } from "@/lib/form-category-home";
import { fetchTenantFormsByCategory } from "@/server/queries/form.queries";

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(new Date(iso));
}

/**
 * Skjemaer bedriften har laget i denne kategorien, med utfyllinger.
 * Vises i funksjonen kategorien peker på.
 */
export async function CategoryFormsSection({ category }: { category: FormCategory }) {
  const home = formCategoryHome(category);
  if (!home) return null;
  const data = await fetchTenantFormsByCategory(category);
  if (!data) return null;

  const createHref = `/dashboard/forms/new?category=${category}`;

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Skjemaer</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{home.summary}</p>
        </div>
        <Button variant="outline" asChild>
          <Link href={createHref}>Nytt skjema</Link>
        </Button>
      </div>

      {data.forms.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ingen skjemaer i denne kategorien ennå. Nye skjemaer med kategorien {home.label} vises her.
        </p>
      ) : (
        <div className="divide-y rounded-2xl border bg-card">
          {data.forms.map((form) => (
            <div key={form.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{form.title}</p>
                {form.description && (
                  <p className="text-sm text-muted-foreground">{form.description}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  {form.submissionCount === 0
                    ? "Ingen utfyllinger"
                    : form.submissionCount === 1
                      ? "1 utfylling"
                      : `${form.submissionCount} utfyllinger`}
                  {form.latestSubmissionAt ? ` · sist ${formatWhen(form.latestSubmissionAt)}` : ""}
                  {!form.isActive ? " · inaktiv" : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {form.isActive && (
                  <Button asChild>
                    <Link href={`/dashboard/forms/${form.id}/fill?returnUrl=${encodeURIComponent(home.href)}`}>
                      Fyll ut
                    </Link>
                  </Button>
                )}
                <Button variant="outline" asChild>
                  <Link href={`/dashboard/forms/${form.id}?returnUrl=${encodeURIComponent(home.href)}`}>
                    Utfyllinger
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {data.submissions.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Siste utfyllinger</h3>
          <ul className="divide-y rounded-2xl border bg-card">
            {data.submissions.map((submission) => (
              <li key={submission.id}>
                <Link
                  href={`/dashboard/forms/${submission.formId}/submissions/${submission.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-muted/50"
                >
                  <span className="font-medium">{submission.formTitle}</span>
                  <span className="text-muted-foreground">
                    {submission.submissionNumber ? `${submission.submissionNumber} · ` : ""}
                    {formatWhen(submission.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
