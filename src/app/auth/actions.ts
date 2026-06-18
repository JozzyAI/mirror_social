"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const supabase = await createClient();
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) return error.message;

  // Keep the app-level users row in sync
  if (data.user) {
    await supabase
      .from("users")
      .upsert({ id: data.user.id, email: data.user.email! }, { onConflict: "id" });
  }

  revalidatePath("/", "layout");
  redirect("/onboarding");
}

export async function signUp(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const supabase = await createClient();
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    ...(siteUrl && {
      options: { emailRedirectTo: `${siteUrl}/auth/callback` },
    }),
  });

  if (error) return error.message;

  // Upsert immediately for projects with email confirmation disabled
  if (data.user && data.session) {
    await supabase
      .from("users")
      .upsert({ id: data.user.id, email: data.user.email! }, { onConflict: "id" });
    revalidatePath("/", "layout");
    redirect("/onboarding");
  }

  return "Check your email to confirm your account.";
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
