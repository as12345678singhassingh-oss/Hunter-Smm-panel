
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cfg = {
  url: window.HUNTER_CONFIG?.SUPABASE_URL,
  anonKey: window.HUNTER_CONFIG?.SUPABASE_ANON_KEY
};

const statusEl = document.querySelector('#status');

let supabase = null;

if (
  cfg.url &&
  cfg.anonKey &&
  cfg.url.startsWith('https://') &&
  cfg.anonKey.startsWith('sb_publishable_')
) {
  supabase = createClient(cfg.url, cfg.anonKey);

  statusEl.textContent =
    'Supabase configuration loaded. You can create an account or sign in.';
} else {
  statusEl.textContent =
    'Configuration missing: check config.js URL and Publishable key.';
}

document.querySelector('#signup').addEventListener('click', async () => {
  if (!supabase) {
    alert('Please configure Supabase first.');
    return;
  }

  const email = document.querySelector('#email').value.trim();
  const password = document.querySelector('#password').value;

  if (!email || !password) {
    statusEl.textContent = 'Enter your email and password.';
    return;
  }

  statusEl.textContent = 'Creating account...';

  const { error } = await supabase.auth.signUp({
    email,
    password
  });

  statusEl.textContent = error
    ? error.message
    : 'Account request submitted. Check your email if confirmation is enabled.';
});

document.querySelector('#login').addEventListener('click', async () => {
  if (!supabase) {
    alert('Please configure Supabase first.');
    return;
  }

  const email = document.querySelector('#email').value.trim();
  const password = document.querySelector('#password').value;

  if (!email || !password) {
    statusEl.textContent = 'Enter your email and password.';
    return;
  }

  statusEl.textContent = 'Signing in...';

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  statusEl.textContent = error
    ? error.message
    : 'Signed in successfully.';
});
