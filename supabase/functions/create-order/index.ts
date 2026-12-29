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

  const body = await req.json().catch(() => null);
  const serviceId = body?.service_id;
  const targetUrl = String(body?.target_url ?? "").trim();
  const quantity = Number(body?.quantity);

  if (
    !serviceId ||
    !/^https:\/\/\S+$/i.test(targetUrl) ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 100000
  ) {
    return json({
      error: "Provide a service, HTTPS target URL, and quantity from 1 to 100000."
    }, 400);
  }

  const admin = createClient(url, serviceKey);

  const { data, error } = await admin.rpc("place_panel_order", {
    p_user_id: user.id,
    p_service_id: serviceId,
    p_target_url: targetUrl,
    p_quantity: quantity,
  });

  if (error) {
    return json({ error: "Order could not be placed", detail: error.message }, 400);
  }

  return json({ order: data }, 200);
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

