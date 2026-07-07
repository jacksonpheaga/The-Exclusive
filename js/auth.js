const loginForm = document.querySelector("[data-login-form]");
const authMessage = document.querySelector("[data-auth-message]");
const logoutButton = document.querySelector("[data-logout-button]");
const requiresAuth = document.body.hasAttribute("data-require-auth");

function showAuthMessage(message, type = "error") {
  if (!authMessage) return;
  authMessage.textContent = message;
  authMessage.dataset.type = type;
}

async function protectAdminPage() {
  if (!requiresAuth) return;

  if (!isSupabaseConfigured || !supabaseClient) {
    window.location.href = "login.html";
    return;
  }

  const { data } = await supabaseClient.auth.getSession();
  if (!data.session) {
    window.location.href = "login.html";
  }
}

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isSupabaseConfigured || !supabaseClient) {
      showAuthMessage("Add your Supabase URL and anon key in js/supabase-config.js first.");
      return;
    }

    const formData = new FormData(loginForm);
    const email = formData.get("email");
    const password = formData.get("password");

    showAuthMessage("Signing in...", "info");

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      showAuthMessage(error.message);
      return;
    }

    window.location.href = "admin.html";
  });
}

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    if (supabaseClient) await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

protectAdminPage();