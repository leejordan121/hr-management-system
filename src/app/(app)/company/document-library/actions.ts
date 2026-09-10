"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { MAX_DOCUMENT_FILE_SIZE_BYTES } from "@/lib/documents/file-size";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { companyDocumentSchema } from "@/lib/validations/company-document";

export type ActionResult = { error: string } | { success: true };
export type SignedUrlResult = { error: string } | { url: string };

export async function createCompanyDocument(formData: FormData): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const profile = await getCurrentProfile();
  const parsed = companyDocumentSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
    issued_date: formData.get("issued_date"),
    expiry_date: formData.get("expiry_date"),
    issuing_authority: formData.get("issuing_authority"),
    visibility: formData.get("visibility"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const file = formData.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) return { error: "File must be under 10MB." };

  const supabase = await createClient();
  const documentId = crypto.randomUUID();

  let filePath: string | null = null;
  if (hasFile && file instanceof File) {
    const ext = file.name.split(".").pop() ?? "pdf";
    filePath = `${check.companyId}/${documentId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("company-document-library").upload(filePath, file);
    if (uploadError) return { error: uploadError.message };
  }

  const { error } = await supabase.from("company_documents").insert({
    id: documentId,
    company_id: check.companyId,
    uploaded_by: profile?.id ?? null,
    name: data.name,
    category: data.category,
    file_path: filePath,
    issued_date: data.issued_date || null,
    expiry_date: data.expiry_date || null,
    issuing_authority: data.issuing_authority || null,
    visibility: data.visibility,
    notes: data.notes || null,
  });
  if (error) {
    if (filePath) await supabase.storage.from("company-document-library").remove([filePath]);
    return { error: error.message };
  }

  revalidatePath("/company/document-library");
  revalidatePath("/document-library");
  return { success: true };
}

export async function updateCompanyDocument(documentId: string, formData: FormData): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = companyDocumentSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
    issued_date: formData.get("issued_date"),
    expiry_date: formData.get("expiry_date"),
    issuing_authority: formData.get("issuing_authority"),
    visibility: formData.get("visibility"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("company_documents")
    .select("id, file_path")
    .eq("id", documentId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Document not found." };

  const file = formData.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) return { error: "File must be under 10MB." };

  let filePath = existing.file_path;
  if (hasFile && file instanceof File) {
    const ext = file.name.split(".").pop() ?? "pdf";
    filePath = `${check.companyId}/${documentId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("company-document-library").upload(filePath, file);
    if (uploadError) return { error: uploadError.message };
  }

  const { error } = await supabase
    .from("company_documents")
    .update({
      name: data.name,
      category: data.category,
      file_path: filePath,
      issued_date: data.issued_date || null,
      expiry_date: data.expiry_date || null,
      issuing_authority: data.issuing_authority || null,
      visibility: data.visibility,
      notes: data.notes || null,
    })
    .eq("id", documentId);
  if (error) return { error: error.message };

  if (hasFile && existing.file_path && existing.file_path !== filePath) {
    await supabase.storage.from("company-document-library").remove([existing.file_path]);
  }

  revalidatePath("/company/document-library");
  revalidatePath("/document-library");
  return { success: true };
}

export async function deleteCompanyDocument(documentId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("company_documents")
    .select("file_path")
    .eq("id", documentId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Document not found." };

  const { error } = await supabase.from("company_documents").delete().eq("id", documentId);
  if (error) return { error: error.message };

  if (existing.file_path) {
    await supabase.storage.from("company-document-library").remove([existing.file_path]);
  }

  revalidatePath("/company/document-library");
  revalidatePath("/document-library");
  return { success: true };
}

export async function getCompanyDocumentUrl(documentId: string): Promise<SignedUrlResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("company_documents")
    .select("file_path")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc?.file_path) return { error: "No file attached to this document." };

  const { data: signed, error } = await supabase.storage
    .from("company-document-library")
    .createSignedUrl(doc.file_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
