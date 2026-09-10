"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { MAX_DOCUMENT_FILE_SIZE_BYTES } from "@/lib/documents/file-size";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { documentMetadataSchema } from "@/lib/validations/document";

export type ActionResult = { error: string } | { success: true };
export type SignedUrlResult = { error: string } | { url: string };

export async function uploadDocument(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const profile = await getCurrentProfile();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file provided." };
  }
  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return { error: "File must be under 10MB." };
  }

  const metadata = documentMetadataSchema.safeParse({
    document_name: formData.get("document_name"),
    document_type: formData.get("document_type"),
    issued_date: formData.get("issued_date"),
    expiry_date: formData.get("expiry_date"),
    issuing_authority: formData.get("issuing_authority"),
    visibility: formData.get("visibility"),
    notes: formData.get("notes"),
  });
  if (!metadata.success) {
    return { error: metadata.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = metadata.data;

  const supabase = await createClient();
  const ext = file.name.split(".").pop() ?? "pdf";
  const path = `${check.companyId}/${employeeId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("employee-documents")
    .upload(path, file);

  if (uploadError) return { error: uploadError.message };

  const { error: insertError } = await supabase
    .from("employee_documents")
    .insert({
      company_id: check.companyId,
      employee_id: employeeId,
      uploaded_by: profile?.id ?? null,
      document_name: data.document_name,
      document_type: data.document_type,
      file_path: path,
      issued_date: data.issued_date || null,
      expiry_date: data.expiry_date || null,
      issuing_authority: data.issuing_authority || null,
      visibility: data.visibility,
      notes: data.notes || null,
    });

  if (insertError) {
    await supabase.storage.from("employee-documents").remove([path]);
    return { error: insertError.message };
  }

  revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}

export async function updateDocumentMetadata(
  documentId: string,
  employeeId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = documentMetadataSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("employee_documents")
    .update({
      document_name: data.document_name,
      document_type: data.document_type,
      issued_date: data.issued_date || null,
      expiry_date: data.expiry_date || null,
      issuing_authority: data.issuing_authority || null,
      visibility: data.visibility,
      notes: data.notes || null,
    })
    .eq("id", documentId)
    .eq("company_id", check.companyId);

  if (error) return { error: error.message };

  revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}

export async function deleteDocument(
  documentId: string,
  employeeId: string,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: doc, error: fetchError } = await supabase
    .from("employee_documents")
    .select("file_path")
    .eq("id", documentId)
    .eq("company_id", check.companyId)
    .single();

  if (fetchError || !doc) {
    return { error: fetchError?.message ?? "Document not found." };
  }

  const { error: deleteError } = await supabase
    .from("employee_documents")
    .delete()
    .eq("id", documentId)
    .eq("company_id", check.companyId);

  if (deleteError) return { error: deleteError.message };

  await supabase.storage.from("employee-documents").remove([doc.file_path]);

  revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}

export async function getDocumentSignedUrl(
  documentId: string,
): Promise<SignedUrlResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { data: doc, error: fetchError } = await supabase
    .from("employee_documents")
    .select("file_path")
    .eq("id", documentId)
    .single();

  if (fetchError || !doc) {
    return { error: fetchError?.message ?? "Document not found." };
  }

  const { data: signed, error: signError } = await supabase.storage
    .from("employee-documents")
    .createSignedUrl(doc.file_path, 60);

  if (signError || !signed) {
    return { error: signError?.message ?? "Could not create link." };
  }

  return { url: signed.signedUrl };
}
