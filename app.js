
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cfg = window.HUNTER_CONFIG || {};
const statusEl = document.querySelector('#status');

const supabase = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY
  ? createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
  : null;

const shell = document.querySelector('.shell');

function showMessage(message) {
  if (statusEl) statusEl.textContent = message;
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function showDashboard(user) {
  shell.innerHTML = `
    <header>
      <div class="mark">H</div>
      <div>
        <h1>Hunter SMM Panel</h1>
        <p>Welcome to your dashboard</p>
      </div>
    </header>

    <section class="panel">
      <h2>Dashboard</h2>
      <p>Welcome, ${escapeHTML(user.email)}</p>
      <p>Account Status: Logged In</p>
    </section>

    <section class="panel">
      <h2>My Account</h2>
      <p>Email: ${escapeHTML(user.email)}</p>
      <p>Wallet Balance: ₹0.00</p>
      <p>Order History: No orders yet</p>
    </section>

    <section class="panel">
      <h2>Services</h2>
      <p>Legitimate social media marketing services will appear here.</p>
    </section>

    <section class="panel">
      <h2>Support</h2>
      <p>Contact support for account assistance.</p>
    </section>

    <button id="logout">Logout</button>
    <footer>Hunter SMM Panel</footer>
  `;

  document.querySelector('#logout').addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      alert(error.message);
      return;
    }
    location.reload();
  });
}

async function loadApp() {
  if (!supabase) {
    showMessage('Configuration missing. Check config.js.');
    return;
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    showMessage(error.message);
    return;
  }

  if (data.session) {
    showDashboard(data.session.user);
    return;
  }

  showMessage('Supabase connected. Please sign in or create an account.');

  document.querySelector('#signup')?.addEventListener('click', async () => {
    const email = document.querySelector('#email').value.trim();
    const password = document.querySelector('#password').value;

    if (!email || !password) {
      showMessage('Enter email and password.');
      return;
    }

    const { error } = await supabase.auth.signUp({ email, password });
    showMessage(error ? error.message : 'Account request submitted. Check your email.');
  });

  document.querySelector('#login')?.addEventListener('click', async () => {
    const email = document.querySelector('#email').value.trim();
    const password = document.querySelector('#password').value;

    if (!email || !password) {
      showMessage('Enter email and password.');
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      showMessage(error.message);
      return;
    }

    showDashboard(data.user);
  });
}

supabase?.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_IN' && session?.user) {
    showDashboard(session.user);
  }
});

loadApp();
