"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

function getSafeReturnTo(value: FormDataEntryValue | null): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";

  const destination = new URL(value, "http://localhost");
  if (destination.origin !== "http://localhost" || destination.pathname.startsWith("/login") || destination.pathname.startsWith("/register")) return "/";
  return value;
}

export async function register(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");
  const returnTo = getSafeReturnTo(formData.get("returnTo"));
  const returnToQuery = `&returnTo=${encodeURIComponent(returnTo)}`;

  if (typeof email !== "string" || typeof password !== "string" || typeof confirmPassword !== "string" || !email.trim()) {
    redirect(`/register?error=signup${returnToQuery}`);
  }

  if (password.length < 6) {
    redirect(`/register?error=weak-password${returnToQuery}`);
  }

  if (password !== confirmPassword) {
    redirect(`/register?error=password-mismatch${returnToQuery}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { emailRedirectTo: "https://quandedanh.online/login?registered=confirmed" },
  });

  if (error) redirect(`/register?error=signup${returnToQuery}`);
  const registrationStatus = data.session ? "created" : "confirm-email";
  if (data.session) await supabase.auth.signOut({ scope: "local" });

  redirect(`/login?registered=${registrationStatus}&returnTo=${encodeURIComponent(returnTo)}`);
}
