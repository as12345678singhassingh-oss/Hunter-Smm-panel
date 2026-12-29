
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Sign-in required" }, 401);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "Invalid session" }, 401);

  const admin = createClient(url, serviceKey);
  const { data: profile } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) {
    return json({ error: "Admin access required" }, 403);
  }

  const body = await req.json().catch(() => null);
  const userId = String(body?.user_id ?? "");
  const amount = Number(body?.amount);
  const note = String(body?.note ?? "").slice(0, 240);

  if (!userId || !Number.isFinite(amount) || amount === 0 ||
      Math.abs(amount) > 100000 || !note) {
    return json({ error: "Invalid user, amount, or note" }, 400);
  }

  const { error } = await admin.from("wallet_ledger").insert({
    user_id: userId,
    amount,
    entry_type: "admin_adjustment",
    note,
  });

  if (error) return json({ error: "Wallet adjustment failed" }, 400);
  return json({ ok: true });
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
