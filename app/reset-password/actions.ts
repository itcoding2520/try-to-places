"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function resetPassword(_state: { error?: string; success?: boolean }, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 6) return { error: "Mật khẩu cần ít nhất 6 ký tự." };
  if (password !== formData.get("confirmPassword")) return { error: "Mật khẩu xác nhận không khớp." };
  const supabase = await createClient();
  const { data, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !data.user) return { error: "Link đã hết hạn. Vui lòng yêu cầu link mới." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Không thể đổi mật khẩu. Hãy dùng mật khẩu mới khác mật khẩu cũ hoặc yêu cầu link mới." };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?reset=success");
}
