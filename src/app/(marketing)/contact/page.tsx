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
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950">
        <div className="pointer-events-none absolute -top-24 left-1/2 size-96 -translate-x-1/2 rounded-full bg-violet-500/25 blur-[100px]" />
        <div className="relative mx-auto max-w-2xl px-6 py-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance text-white">Talk to us</h1>
          <p className="mx-auto mt-3 max-w-xl text-violet-100/80">
            Questions about a larger rollout, custom needs, or anything else? Tell us a bit
            about your team and we&apos;ll get back to you.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-xl px-6 py-16">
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

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-violet-500/25 hover:from-indigo-500 hover:to-violet-500"
              disabled={loading}
            >
              {loading ? "Sending..." : "Send message"}
            </Button>
          </form>
        </Form>
      )}
      </section>
    </>
  );
}
