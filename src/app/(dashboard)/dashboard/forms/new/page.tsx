import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { FormBuilder } from "@/components/forms/form-builder";
import { isFormCategory } from "@/lib/form-category-home";

export default async function NewFormPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const session = await getServerSession(authOptions);
  const { category } = await searchParams;

  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  const initialCategory = category && isFormCategory(category) ? category : undefined;

  return (
    <div>
      <FormBuilder
        tenantId={session.user.tenantId}
        initialData={initialCategory ? { category: initialCategory } : undefined}
      />
    </div>
  );
}

