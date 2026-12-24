import { FormBuilder } from "@/components/forms/form-builder";

export default function AdminNewFormTemplatePage() {
  return (
    <FormBuilder
      tenantId="library"
      saveUrl="/api/admin/forms"
      redirectTo="/admin/malbibliotek/skjema"
    />
  );
}
