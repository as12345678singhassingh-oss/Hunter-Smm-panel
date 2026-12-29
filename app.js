const cfg = window.HUNTER_CONFIG || {};
const configured = cfg.SUPABASE_URL?.startsWith("https://") &&
  !cfg.SUPABASE_URL.includes("YOUR_PROJECT") && cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
const $ = (id) => document.getElementById(id);
let sb, currentUser, services = [];

function msg(id, text, bad=false) { const el=$(id); el.textContent=text; el.style.color=bad?"#ff8997":"#70e5ad"; }
function money(v) { return "₹" + Number(v).toFixed(2); }
function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

if (!configured) {
  msg("authMsg", "Setup required: add your Supabase Project URL and anon key in config.js.", true);
  $("signup").disabled = $("signin").disabled = true;
} else {
  sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  $("signup").onclick = async () => {
    const {error} = await sb.auth.signUp({email:$("email").value.trim(),password:$("password").value});
    msg("authMsg", error ? error.message : "Account created. Check your email if confirmation is enabled.");
  };
  $("signin").onclick = async () => {
    const {error} = await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    msg("authMsg", error ? error.message : "Signed in.");
    if (!error) await loadPortal();
  };
  $("logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
  $("place").onclick = placeOrder;
  $("adjust").onclick = adjustWallet;
  sb.auth.getSession().then(({data}) => { if (data.session) loadPortal(); });
}

async function loadPortal() {
  const {data:{user}} = await sb.auth.getUser(); if(!user) return;
  currentUser=user; $("auth").classList.add("hidden"); $("portal").classList.remove("hidden"); $("logout").classList.remove("hidden");
  const [{data:profile},{data:svc,error:svcErr},{data:ledger},{data:orders}] = await Promise.all([
    sb.from("profiles").select("is_admin").eq("id",user.id).single(),
    sb.from("services").select("id,name,description,price_per_unit,unit_label").eq("active",true).order("name"),
    sb.from("wallet_ledger").select("amount").eq("user_id",user.id),
    sb.from("orders").select("created_at,service_id,target_url,quantity,total,status,services(name)").order("created_at",{ascending:false}).limit(100)
  ]);
  if(svcErr) msg("orderMsg", "Could not load services: "+svcErr.message,true);
  services=svc||[];
  $("services").innerHTML=services.map(s=>`<div class="service"><b>${escapeHtml(s.name)}</b><small>${escapeHtml(s.description)}</small><em>${money(s.price_per_unit)} / ${escapeHtml(s.unit_label)}</em></div>`).join("") || "No active services yet.";
  $("service").innerHTML='<option value="">Choose a service</option>'+services.map(s=>`<option value="${s.id}">${escapeHtml(s.name)} — ${money(s.price_per_unit)}</option>`).join("");
  const bal=(ledger||[]).reduce((a,x)=>a+Number(x.amount),0); $("balance").textContent=money(bal);
  $("orders").innerHTML=(orders||[]).map(o=>`<tr><td>${new Date(o.created_at).toLocaleString()}</td><td>${escapeHtml(o.services?.name||"Service")}</td><td>${escapeHtml(o.target_url)}</td><td>${o.quantity}</td><td>${money(o.total)}</td><td>${escapeHtml(o.status)}</td></tr>`).join("") || '<tr><td colspan="6">No orders yet.</td></tr>';
  if(profile?.is_admin) $("adminPanel").classList.remove("hidden");
}

async function placeOrder() {
  msg("orderMsg","");
  const service_id=$("service").value, target_url=$("target").value.trim(), quantity=Number($("quantity").value);
  if(!service_id || !target_url || !Number.isInteger(quantity) || quantity<1) return msg("orderMsg","Select a service, enter an HTTPS URL and valid quantity.",true);
  const {data:{session}}=await sb.auth.getSession();
  const {data,error}=await sb.functions.invoke("create-order",{body:{service_id,target_url,quantity},headers:{Authorization:`Bearer ${session.access_token}`}});
  if(error) return msg("orderMsg",error.message,true);
  msg("orderMsg","Order saved as pending. No external service has been delivered.");
  await loadPortal();
}

async function adjustWallet() {
  msg("adminMsg","");
  const {data:{session}}=await sb.auth.getSession();
  const {error}=await sb.functions.invoke("admin-adjust-wallet",{
    body:{user_id:$("adjustUser").value.trim(),amount:Number($("adjustAmount").value),note:$("adjustNote").value.trim()},
    headers:{Authorization:`Bearer ${session.access_token}`}
  });
  msg("adminMsg",error?error.message:"Audited ledger adjustment recorded.",!!error);
  if(!error) await loadPortal();
}
