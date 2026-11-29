/** Browser-safe login orchestration; tokens are passed only to the auth client, never stored here. */
export const LOGIN_UNAVAILABLE = "Admin sign-in is temporarily unavailable. Please try again when Lovable Cloud is active.";

export function loginErrorMessage(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { code?: string; status?: number; message?: string } : {};
  if (detail.code === "invalid_credentials") return "Incorrect email or password. Please try again.";
  if (detail.code === "email_not_confirmed") return "Please confirm your email before signing in.";
  if (detail.status === 429) return "Too many sign-in attempts. Please wait and try again.";
  if ((detail.status ?? 0) >= 500 || /fetch|network|1016|unexpected token/i.test(detail.message ?? "")) return LOGIN_UNAVAILABLE;
  return detail.message || (error instanceof Error ? error.message : "Sign in failed. Please try again.");
}

type LoginSession = { accessToken: string; refreshToken: string };
type LoginSteps = {
  install: (session: LoginSession) => Promise<void>;
  verifyNetwork: () => Promise<unknown>;
  verifyUser: () => Promise<{ email?: string } | null>;
  clearLocalSession: () => Promise<unknown>;
};

/** Never navigate until session installation, network authorization and user validation all succeed. */
export async function establishAdminSession(session: LoginSession, steps: LoginSteps) {
  try {
    await steps.install(session);
    await steps.verifyNetwork();
    const user = await steps.verifyUser();
    if (!user) throw new Error("Your session could not be verified. Please sign in again.");
    return user;
  } catch (error) {
    // Local cleanup cannot revoke other devices or change the account/password.
    await steps.clearLocalSession().catch(() => undefined);
    throw error;
  }
}

export function readRememberedEmail() {
  try { return window.localStorage.getItem("pkg-admin-email"); } catch { return null; }
}
export function rememberAdminEmail(email: string | null) {
  try {
    if (email) window.localStorage.setItem("pkg-admin-email", email);
    else window.localStorage.removeItem("pkg-admin-email");
  } catch { /* Remembering an email is optional; storage restrictions must not break login. */ }
}