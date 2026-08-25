import { z } from "zod";

export const contactInquirySchema = z.object({
  name: z.string().trim().min(1, "Your name is required").max(200),
  workEmail: z.email("Enter a valid email"),
  companyName: z.string().trim().max(200).optional(),
  message: z.string().trim().min(1, "Tell us a bit about what you need").max(2000),
});

export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
