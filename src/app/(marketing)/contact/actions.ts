"use server";

import { createClient } from "@/lib/supabase/server";
import { contactInquirySchema } from "@/lib/validations/contact";

export type ContactResult = { error: string } | { success: true };

export async function submitContactInquiry(input: unknown): Promise<ContactResult> {
  const parsed = contactInquirySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("contact_inquiries").insert({
    name: parsed.data.name,
    work_email: parsed.data.workEmail,
    company_name: parsed.data.companyName || null,
    message: parsed.data.message,
  });

  if (error) return { error: error.message };
  return { success: true };
}
