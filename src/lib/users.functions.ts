import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { attachSupabaseBearer } from "./supabase-bearer";

const newUserSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(6).max(72),
  nome: z.string().trim().min(1).max(120),
});

export type CreateClientUserResult = { ok: true } | { ok: false; error: string };

// Admin-only: creates a client account that must change its password on first sign-in.
export const createClientUser = createServerFn({ method: "POST" })
  .middleware([attachSupabaseBearer, requireSupabaseAuth])
  .inputValidator((d) => newUserSchema.parse(d))
  .handler(async ({ data, context }): Promise<CreateClientUserResult> => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) {
      return { ok: false, error: "Apenas administradores podem criar contas." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (createError || !created.user) {
      console.error("createClientUser: account creation failed", createError);
      const exists = createError?.code === "email_exists" || /already/i.test(createError?.message ?? "");
      return {
        ok: false,
        error: exists ? "Já existe uma conta com esse CPF ou e-mail." : "Não foi possível criar a conta.",
      };
    }

    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .insert({ id: userId, nome: data.nome, first_login: true });
    const { error: userRoleError } = profileError
      ? { error: profileError }
      : await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "user" });

    if (profileError || userRoleError) {
      console.error("createClientUser: profile setup failed", profileError ?? userRoleError);
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return { ok: false, error: "Não foi possível criar a conta." };
    }

    return { ok: true };
  });
