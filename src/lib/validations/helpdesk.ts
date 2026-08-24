import { z } from "zod";

export const createTicketSchema = z.object({
  category: z.enum(["payroll", "benefits", "it", "leave", "general", "other"]),
  title: z.string().trim().min(1, "Title is required").max(200),
  message: z.string().trim().min(1, "Describe your question or issue").max(5000),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const messageSchema = z.object({
  body: z.string().trim().min(1, "Message can't be empty").max(5000),
});

export type MessageInput = z.infer<typeof messageSchema>;

export const ticketStatusSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
});

export type TicketStatusInput = z.infer<typeof ticketStatusSchema>;
