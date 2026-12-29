import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cfg = window.SUPABASE_CONFIG || {};
const statusEl = document.querySelector('#status');
let supabase = null;
if (cfg.url && cfg.anonKey && !cfg.url.includes('YOUR_') && !cfg.anonKey.includes('YOUR_')) {
  supabase = createClient(cfg.url, cfg.anonKey);
  statusEl.textContent = 'Supabase configuration loaded. You can create an account or sign in.';
} else {
  statusEl.textContent = 'Configuration missing: edit public/config.js with your Project URL and Publishable key.';
}
document.querySelector('#signup').addEventListener('click', async () => {
  if (!supabase) return alert('Please configure Supabase first.');
  const { error } = await supabase.auth.signUp({ email: document.querySelector('#email').value, password: document.querySelector('#password').value });
  statusEl.textContent = error ? error.message : 'Account request submitted. Check your email if confirmation is enabled.';
});
document.querySelector('#login').addEventListener('click', async () => {
  if (!supabase) return alert('Please configure Supabase first.');
  const { error } = await supabase.auth.signInWithPassword({ email: document.querySelector('#email').value, password: document.querySelector('#password').value });
  statusEl.textContent = error ? error.message : 'Signed in successfully.';
});
