import { defineMiddleware } from "void";

// The vite.plus vanity domain is an installer entry point for command-line clients:
//   curl https://vite.plus     | sh   -> shell installer
//   irm  https://vite.plus/ps1 | iex  -> PowerShell installer
// Browsers go to the website instead. Detect them by `Accept: text/html`, not by
// User-Agent: PowerShell also sends a `Mozilla/5.0` User-Agent.
const INSTALL_HOST = "vite.plus";
const WEBSITE = "https://viteplus.dev/";
const INSTALL_SH = "https://viteplus.dev/install.sh";
const INSTALL_PS1 = "https://viteplus.dev/install.ps1";

export function buildViteplusRedirect(
  host: string | undefined,
  requestUrl: string,
  accept?: string,
): string | null {
  if (host !== INSTALL_HOST) return null;
  if (accept?.toLowerCase().includes("text/html")) return WEBSITE;
  const path = new URL(requestUrl).pathname.replace(/\/+$/, "");
  return path === "/ps1" ? INSTALL_PS1 : INSTALL_SH;
}

export default defineMiddleware(async (c, next) => {
  const target = buildViteplusRedirect(c.req.header("host"), c.req.url, c.req.header("accept"));
  if (target) {
    // The target depends on Accept, so a cache must not share it between clients.
    c.header("Vary", "Accept", { append: true });
    return c.redirect(target, 302);
  }
  await next();
});
