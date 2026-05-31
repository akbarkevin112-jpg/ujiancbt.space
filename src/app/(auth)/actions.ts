"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { adminLoginSchema } from "@/schemas";

export interface AuthActionResult {
  error?: string;
  redirectUrl?: string;
}

/**
 * Server Action: Login admin/guru via Supabase Auth.
 * Mengembalikan error message jika gagal, atau redirect jika berhasil.
 */
export async function loginAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  // Validasi input dengan Zod
  const parsed = adminLoginSchema.safeParse(raw);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: "Email atau password salah" };
  }

  // Ambil role dari profile untuk menentukan redirect
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Gagal mengambil data user" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return { redirectUrl: "/unauthorized" };
  }

  // Redirect berdasarkan role
  if (profile.role === "admin") {
    return { redirectUrl: "/admin" };
  } else if (profile.role === "teacher") {
    return { redirectUrl: "/teacher" };
  } else {
    return { redirectUrl: "/unauthorized" };
  }
}

/**
 * Server Action: Logout admin/guru.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
