import { redirect } from "next/navigation";
import { FormBuilder } from "@/components/forms/form-builder";
import { getAdminFormTemplate } from "@/server/actions/admin-template-library.actions";

export default async function AdminEditFormTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getAdminFormTemplate(id);
  if (!result.success) {
    redirect("/admin/malbibliotek/skjema");
  }
  const form = result.data;

  return (
    <FormBuilder
      tenantId="library"
      saveUrl="/api/admin/forms"
      redirectTo="/admin/malbibliotek/skjema"
      initialData={{
        id: form.id,
        title: form.title,
        description: form.description || "",
        category: form.category,
        numberPrefix: form.numberPrefix || "",
        requiresSignature: form.requiresSignature,
        requiresApproval: form.requiresApproval,
        allowAnonymousResponses: form.allowAnonymousResponses,
        accessType: form.accessType,
        allowedRoles: form.allowedRoles ? JSON.parse(form.allowedRoles) : [],
        allowedUsers: form.allowedUsers ? JSON.parse(form.allowedUsers) : [],
        fields: form.fields.map((field) => ({
          id: field.id,
          type: field.fieldType,
          label: field.label,
          placeholder: field.placeholder || "",
          helpText: field.helpText || "",
          illustrationUrl: field.illustrationUrl || "",
          isRequired: field.isRequired,
          order: field.order,
          options: field.options ? JSON.parse(field.options) : undefined,
        })),
      }}
    />
  );
}
