import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Browser-safe Supabase credentials. Never put a service_role/secret key here.
const SUPABASE_URL = 'https://jmpuyzqrweysqrauribz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_tYVf9XdPSCpsD6T_CzrnwQ_JZQbEtTe';
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const dialogIds = ['authDialog', 'writerDialog', 'adminDialog'];
let authMode = 'login';
let currentUser = null;
let currentRole = 'reader';
let toastTimer;

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}
function toast(message, isError = false) {
  const el = $('toast');
  el.textContent = message;
  el.classList.toggle('error', isError);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
}
function setMessage(id, message = '', isError = false) {
  const el = $(id);
  el.textContent = message;
  el.classList.toggle('error-text', isError);
}
function openDialog(id) {
  const el = $(id);
  if (el && !el.open) el.showModal();
}
function closeDialog(id) {
  const el = $(id);
  if (el?.open) el.close();
}
function closeAllDialogs() {
  dialogIds.forEach(closeDialog);
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === 'signup';
  $('authEyebrow').textContent = signup ? 'Join our community' : 'Welcome back';
  $('authTitle').textContent = signup ? 'Create your free account' : 'Log in to Kahani Ghar';
  $('authSubmit').textContent = signup ? 'Create account' : 'Log in';
  $('authNameWrap').classList.toggle('hidden', !signup);
  $('authName').required = signup;
  $('authPassword').autocomplete = signup ? 'new-password' : 'current-password';
  $('switchAuthBtn').textContent = signup ? 'Already have an account? Log in' : 'Create a free account';
  $('forgotBtn').classList.toggle('hidden', signup);
  setMessage('authMessage');
}
function openAuth(mode) {
  $('authForm').reset();
  setAuthMode(mode);
  openDialog('authDialog');
}

async function getProfileRole(user) {
  const { data, error } = await supabase
    .from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (error) {
    console.error('Could not read profile role:', error);
    return 'reader'; // Fail closed: never grant admin access in the browser.
  }
  return data?.role === 'admin' ? 'admin' : 'reader';
}

async function refreshSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) console.error('Session lookup failed:', error);
  currentUser = data?.session?.user || null;
  currentRole = currentUser ? await getProfileRole(currentUser) : 'reader';

  $('headerActions').innerHTML = currentUser
    ? `<span class="signed-in-label">${escapeHtml(currentUser.email || 'Signed in')}</span><button class="btn btn-light" id="headerLogoutBtn" type="button">Log out</button>`
    : '<button class="btn btn-light" id="loginBtn" type="button">Log in</button><button class="btn btn-primary" id="joinBtn" type="button">Join free</button>';

  $('accountArea').classList.toggle('hidden', !currentUser);
  $('adminBtn').classList.toggle('hidden', currentRole !== 'admin');
  const displayName = currentUser?.user_metadata?.full_name;
  $('welcomeHeading').textContent = displayName ? `Welcome, ${displayName}` : 'Welcome to your account';

  $('headerLogoutBtn')?.addEventListener('click', logout);
  $('loginBtn')?.addEventListener('click', () => openAuth('login'));
  $('joinBtn')?.addEventListener('click', () => openAuth('signup'));
  await loadPublishedStories();
}

async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) return toast(error.message, true);
  currentUser = null;
  currentRole = 'reader';
  closeAllDialogs();
  await refreshSession();
  toast('You have logged out.');
}

function requireLogin() {
  if (currentUser) return true;
  openAuth('login');
  setMessage('authMessage', 'Please log in or create a free account to continue.');
  return false;
}
function openWriter() {
  if (!requireLogin()) return;
  $('submissionForm').reset();
  setMessage('submissionMessage');
  openDialog('writerDialog');
}

$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  const submit = $('authSubmit');
  submit.disabled = true;
  setMessage('authMessage', 'Please wait…');
  try {
    if (authMode === 'signup') {
      const fullName = $('authName').value.trim();
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { data: { full_name: fullName } }
      });
      if (error) throw error;
      if (data.session) {
        closeDialog('authDialog');
        toast('Account created. Welcome to Kahani Ghar!');
      } else {
        setMessage('authMessage', 'Account created. Please confirm your email using the link we sent, then log in.');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      closeDialog('authDialog');
      toast('Login successful.');
    }
    await refreshSession();
  } catch (error) {
    setMessage('authMessage', error.message || 'Something went wrong. Please try again.', true);
  } finally {
    submit.disabled = false;
  }
});

$('switchAuthBtn').addEventListener('click', () => {
  $('authForm').reset();
  setAuthMode(authMode === 'login' ? 'signup' : 'login');
});

$('forgotBtn').addEventListener('click', async () => {
  const email = $('authEmail').value.trim();
  if (!email) return setMessage('authMessage', 'Enter your email address first.', true);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });
  setMessage('authMessage',
    error ? error.message : 'Password reset link sent. Please check your email.',
    !!error
  );
});

$('writeBtn2').addEventListener('click', openWriter);
$('accountWriteBtn').addEventListener('click', openWriter);
$('logoutBtn').addEventListener('click', logout);

$('submissionForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!requireLogin()) return;

  const contentType = $('contentType').value;
  const payload = {
    author_id: currentUser.id,
    content_type: contentType,
    title: $('storyTitle').value.trim(),
    body: $('storyBody').value.trim(),
    language: $('storyLang').value,
    is_anonymous: contentType === 'confession' && $('anonymousCheck').checked,
    status: 'pending'
  };

  const submit = $('submissionSubmit');
  submit.disabled = true;
  setMessage('submissionMessage', 'Submitting your writing…');
  try {
    const { error } = await supabase.from('submissions').insert(payload);
    if (error) throw error;
    $('submissionForm').reset();
    setMessage('submissionMessage', 'Submitted successfully. Your writing is now waiting for admin approval.');
    toast('Your submission has been received.');
  } catch (error) {
    setMessage('submissionMessage', error.message || 'Submission failed. Please try again.', true);
  } finally {
    submit.disabled = false;
  }
});

async function loadPublishedStories() {
  const host = $('storyList');
  const { data, error } = await supabase
    .from('published_submissions')
    .select('id,content_type,title,body,language,is_anonymous,created_at')
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    console.error('Published stories could not load:', error);
    host.innerHTML = '<div class="empty-state"><h3>Stories could not be loaded</h3><p>Please refresh the page in a moment.</p></div>';
    return;
  }
  if (!data?.length) {
    host.innerHTML = `<div class="empty-state"><div class="empty-icon">✎</div><h3>Your next favourite story is waiting</h3><p>New stories will appear here after they are reviewed and approved by our team.</p><button class="btn btn-primary" id="writeBtn" type="button">Become a writer</button></div>`;
    $('writeBtn').addEventListener('click', openWriter);
    return;
  }

  const typeLabels = { story: 'Story / Novel', aap_beeti: 'Aap Beeti', confession: 'Confession' };
  const langLabels = { ur: 'Urdu', roman_urdu: 'Roman Urdu', hi: 'Hindi', en: 'English' };
  host.innerHTML = data.map((story) => {
    const body = story.body || '';
    const preview = body.length > 260 ? `${body.slice(0, 260)}…` : body;
    const date = story.created_at ? new Date(story.created_at).toLocaleDateString() : '';
    return `<article class="story-card">
      <p class="eyebrow">${escapeHtml(typeLabels[story.content_type] || 'Story')}</p>
      <h3>${escapeHtml(story.title || 'Untitled')}</h3>
      <p>${escapeHtml(preview)}</p>
      <small>${story.is_anonymous ? 'Anonymous' : 'Kahani Ghar community'}${story.language ? ` · ${escapeHtml(langLabels[story.language] || story.language)}` : ''}${date ? ` · ${escapeHtml(date)}` : ''}</small>
    </article>`;
  }).join('');
}

async function loadAdminQueue() {
  if (currentRole !== 'admin') return toast('Admin access required.', true);
  openDialog('adminDialog');
  $('adminList').innerHTML = '<p>Loading pending submissions…</p>';

  const { data, error } = await supabase
    .from('submissions')
    .select('id,content_type,title,body,language,is_anonymous,created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error) {
    $('adminList').textContent = `Could not load submissions: ${error.message}`;
    return;
  }
  if (!data?.length) {
    $('adminList').innerHTML = '<p>No pending submissions right now.</p>';
    return;
  }

  $('adminList').innerHTML = data.map((item) => `
    <article class="admin-item">
      <div class="admin-copy">
        <p class="eyebrow">${escapeHtml(item.content_type)} · ${escapeHtml(escapeHtml(item.language || '') || '')}</p>
        <h3>${escapeHtml(item.title || 'Untitled')}</h3>
        <p>${escapeHtml(item.body || '')}</p>
        <small>${item.is_anonymous ? 'Anonymous submission' : 'Named submission'} · ${item.created_at ? escapeHtml(new Date(item.created_at).toLocaleString()) : ''}</small>
      </div>
      <div class="admin-controls">
        <button class="btn btn-primary" type="button" data-approve="${escapeHtml(item.id)}">Approve</button>
        <button class="btn btn-light" type="button" data-reject="${escapeHtml(item.id)}">Reject</button>
      </div>
    </article>`).join('');

  $('adminList').querySelectorAll('[data-approve]').forEach((button) => {
    button.addEventListener('click', () => moderate(button.dataset.approve, 'approved'));
  });
  $('adminList').querySelectorAll('[data-reject]').forEach((button) => {
    button.addEventListener('click', () => moderate(button.dataset.reject, 'rejected'));
  });
}

async function moderate(id, status) {
  const buttons = $('adminList').querySelectorAll('button');
  buttons.forEach((button) => { button.disabled = true; });
  const { error } = await supabase.from('submissions').update({ status }).eq('id', id);
  if (error) {
    buttons.forEach((button) => { button.disabled = false; });
    return toast(error.message, true);
  }
  toast(status === 'approved' ? 'Approved. This submission is now published.' : 'Submission rejected.');
  await loadAdminQueue();
  await loadPublishedStories();
}

$('adminBtn').addEventListener('click', loadAdminQueue);
document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => closeDialog(button.dataset.close));
});
for (const id of dialogIds) {
  $(id).addEventListener('click', (event) => {
    if (event.target === $(id)) closeDialog(id);
  });
}

$('year').textContent = new Date().getFullYear();
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
    queueMicrotask(() => refreshSession());
  }
});
await refreshSession();


/* Kahani Ghar PWA: install prompt and service worker */
let deferredInstallPrompt = null;
const installPromptBox = $('installPrompt');
const installAppButton = $('installAppBtn');

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installPromptBox) installPromptBox.hidden = false;
});

installAppButton?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) {
    toast('Chrome menu (⋮) se "Install app" ya "Add to Home screen" select karein.');
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  if (installPromptBox) installPromptBox.hidden = true;
});

window.addEventListener('appinstalled', () => {
  if (installPromptBox) installPromptBox.hidden = true;
  toast('Kahani Ghar app installed. Welcome!');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js')
      .catch((error) => console.warn('App offline setup could not start:', error));
  });
}
