"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, OctagonAlert } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { contactInquirySchema, type ContactInquiryInput } from "@/lib/validations/contact";

import { submitContactInquiry } from "./actions";

export default function ContactPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const form = useForm({
    resolver: zodResolver(contactInquirySchema),
    defaultValues: { name: "", workEmail: "", companyName: "", message: "" },
  });

  async function onSubmit(values: ContactInquiryInput) {
    setLoading(true);
    setError(null);

    const result = await submitContactInquiry(values);

    if ("error" in result) {
      setError(result.error);
      setLoading(false);
      return;
    }

    setSubmitted(true);
  }

  return (
    <section className="mx-auto max-w-xl px-6 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Talk to us</h1>
        <p className="mt-3 text-muted-foreground">
          Questions about a larger rollout, custom needs, or anything else? Tell us a bit
          about your team and we&apos;ll get back to you.
        </p>
      </div>

      {submitted ? (
        <Alert className="mt-10">
          <CheckCircle2 />
          <AlertDescription>
            Thanks -- we&apos;ve got your message and will reach out soon.
          </AlertDescription>
        </Alert>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-10 space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your name</FormLabel>
                  <FormControl>
                    <Input autoComplete="name" placeholder="Jane Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="workEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Work email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="companyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company name (optional)</FormLabel>
                  <FormControl>
                    <Input autoComplete="organization" placeholder="Acme Inc." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>How can we help?</FormLabel>
                  <FormControl>
                    <Textarea rows={5} placeholder="Tell us about your team and what you need..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <Alert variant="destructive">
                <OctagonAlert />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Sending..." : "Send message"}
            </Button>
          </form>
        </Form>
      )}
    </section>
  );
}
