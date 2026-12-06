/* CineVerse uses Supabase Auth. The publishable key is intended for browser use;
   never place a service_role/secret key in this file. */
const SUPABASE_URL = "https://zlyrvmkhvyhyrkgronlg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Mn_sZ5cRw__YVBtKccYSvg_WFd_gpQM";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
let mode = "login";

function setMessage(text, success = false) {
  $("message").textContent = text;
  $("message").classList.toggle("success", success);
}
function setMode(nextMode) {
  mode = nextMode;
  const signup = mode === "signup";
  $("login-tab").classList.toggle("active", !signup);
  $("signup-tab").classList.toggle("active", signup);
  $("auth-title").textContent = signup ? "Create your account" : "Welcome back";
  $("auth-subtitle").textContent = signup
    ? "Join CineVerse and start building your movie universe."
    : "Sign in to continue your CineVerse journey.";
  $("submit-label").textContent = signup ? "Create account" : "Sign in";
  $("password").autocomplete = signup ? "new-password" : "current-password";
  setMessage("");
}
$("google-btn").addEventListener("click", async () => {
  const button = $("google-btn");
  button.disabled = true;
  button.classList.add("loading");
  setMessage("Connecting to Google…", true);
  try {
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: { access_type: "online", prompt: "select_account" }
      }
    });
    if (error) throw error;
  } catch (error) {
    setMessage(error.message || "Google sign-in could not start. Please try again.");
    button.disabled = false;
    button.classList.remove("loading");
  }
});

$("login-tab").addEventListener("click", () => setMode("login"));
$("signup-tab").addEventListener("click", () => setMode("signup"));
$("year").textContent = new Date().getFullYear();

$("auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = $("email").value.trim().toLowerCase();
  const password = $("password").value;
  const button = $("submit-btn");
  button.disabled = true;
  $("submit-label").textContent = mode === "signup" ? "Creating account…" : "Signing in…";
  setMessage("");
  try {
    if (mode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) throw error;
      if (data.session) {
        setMessage("Account created. You are now signed in.", true);
      } else {
        setMessage("Account request received. Check your email and confirm your address, then sign in.", true);
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setMessage("Signed in successfully.", true);
    }
  } catch (error) {
    setMessage(error.message || "Something went wrong. Please try again.");
  } finally {
    button.disabled = false;
    $("submit-label").textContent = mode === "signup" ? "Create account" : "Sign in";
  }
});

async function renderSession(session) {
  $("auth-view").hidden = Boolean(session);
  $("account-view").hidden = !session;
  if (!session) return;
  const user = session.user;
  const isOwner = user.email?.toLowerCase() === "ar5212773@gmail.com" &&
    user.app_metadata?.role === "admin" &&
    user.app_metadata?.cineverse_owner === true;
  $("account-title").textContent = isOwner ? "Welcome, CineVerse Owner" : "You're signed in";
  $("account-email").textContent = user.email || "";
  $("role-chip").textContent = isOwner ? "OWNER • ADMIN" : "MEMBER ACCOUNT";
  $("account-note").textContent = isOwner
    ? "Your owner account is authenticated. The protected admin dashboard will be added next; only this server-assigned owner role can access it."
    : "Your account is active. Movie discovery, watchlists and reviews will connect to your CineVerse profile as the platform features are completed.";
}
$("signout-btn").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) setMessage(error.message);
  else renderSession(null);
});
supabaseClient.auth.onAuthStateChange((_event, session) => renderSession(session));
supabaseClient.auth.getSession().then(({ data, error }) => {
  if (error) setMessage(error.message);
  renderSession(data.session);
});