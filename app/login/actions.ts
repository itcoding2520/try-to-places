"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

function getSafeReturnTo(value: FormDataEntryValue | null): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  const destination = new URL(value, "http://localhost");
  if (destination.origin !== "http://localhost" || destination.pathname.startsWith("/login")) return "/";

  return value;
}

export async function login(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");
  const returnTo = getSafeReturnTo(formData.get("returnTo"));
  const returnToQuery = `&returnTo=${encodeURIComponent(returnTo)}`;

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    redirect(`/login?error=invalid${returnToQuery}`);
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    redirect(`/login?error=invalid${returnToQuery}`);
  }

  redirect(returnTo);
}
