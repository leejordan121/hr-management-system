"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { avatarColorClass } from "@/lib/avatar-color";
import { computeProfileCompletion } from "@/lib/profile/completion";
import type { ProfileChangeRequest } from "@/lib/types/profile-change";
import { cn } from "@/lib/utils";
import { myProfileSchema, type MyProfileInput } from "@/lib/validations/my-profile";

import type { MyProfileData } from "./page";
import { updateMyProfile, uploadMyAvatar, withdrawProfileChangeRequest } from "./actions";

function formatDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function MyProfileManager({
  profile,
  pendingDateOfBirthChange,
}: {
  profile: MyProfileData;
  pendingDateOfBirthChange: ProfileChangeRequest | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayName = profile.full_name ?? profile.email;
  const completion = computeProfileCompletion({ ...profile, avatar_url: avatarUrl });

  const form = useForm({
    resolver: zodResolver(myProfileSchema),
    defaultValues: {
      phone: profile.phone ?? "",
      gender: profile.gender ?? "",
      date_of_birth: profile.date_of_birth ?? "",
      nationality: profile.nationality ?? "",
      address_line1: profile.address_line1 ?? "",
      city: profile.city ?? "",
      country: profile.country ?? "",
      emergency_contact_name: profile.emergency_contact_name ?? "",
      emergency_contact_phone: profile.emergency_contact_phone ?? "",
    },
  });

  function onSubmit(values: MyProfileInput) {
    startTransition(async () => {
      const result = await updateMyProfile(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.pendingApproval
          ? "Saved. Your date of birth change is pending HR approval."
          : "Profile updated",
      );
    });
  }

  function handleWithdraw() {
    if (!pendingDateOfBirthChange) return;
    startTransition(async () => {
      const result = await withdrawProfileChangeRequest(pendingDateOfBirthChange.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Change request withdrawn");
    });
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.set("avatar", file);
    const result = await uploadMyAvatar(formData);
    setIsUploading(false);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    setAvatarUrl(URL.createObjectURL(file));
    toast.success("Photo updated");
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="flex items-center gap-4">
            <Avatar className="size-16">
              <AvatarImage src={avatarUrl ?? undefined} alt={displayName} />
              <AvatarFallback className={cn("text-lg", avatarColorClass(profile.id))}>
                {initials(displayName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? "Uploading..." : "Change photo"}
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">{profile.email}</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-semibold">{completion.percent}%</p>
              <p className="text-xs text-muted-foreground">
                {completion.filledCount} of {completion.totalCount} fields complete
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Personal information</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Gender</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="date_of_birth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date of birth</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} disabled={!!pendingDateOfBirthChange} />
                  </FormControl>
                  {pendingDateOfBirthChange ? (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-warning/10 p-2 text-xs text-warning">
                      <span>
                        Change to {formatDate(pendingDateOfBirthChange.new_value)} pending HR
                        approval
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={isPending}
                        onClick={handleWithdraw}
                      >
                        Withdraw
                      </Button>
                    </div>
                  ) : (
                    profile.date_of_birth && (
                      <p className="text-xs text-muted-foreground">
                        Changing this again will need HR approval.
                      </p>
                    )
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nationality"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nationality</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address_line1"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>City</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="emergency_contact_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Emergency contact name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="emergency_contact_phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Emergency contact phone</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
