import { describe, expect, it, vi } from "vite-plus/test";
import middleware, { buildViteplusRedirect } from "../middleware/02.redirect-vite-plus";

describe("buildViteplusRedirect", () => {
  it("redirects the bare domain to the shell installer", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/")).toBe(
      "https://viteplus.dev/install.sh",
    );
  });

  it("redirects /ps1 to the PowerShell installer", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/ps1")).toBe(
      "https://viteplus.dev/install.ps1",
    );
  });

  it("tolerates a trailing slash on /ps1", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/ps1/")).toBe(
      "https://viteplus.dev/install.ps1",
    );
  });

  it("redirects any other path to the shell installer", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/anything")).toBe(
      "https://viteplus.dev/install.sh",
    );
  });

  it("ignores query strings when picking the target", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/?ref=docs")).toBe(
      "https://viteplus.dev/install.sh",
    );
  });

  it.each(["https://vite.plus/", "https://vite.plus/ps1", "https://vite.plus/anything"])(
    "redirects a browser from %s to the website",
    (url) => {
      const accept = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
      expect(buildViteplusRedirect("vite.plus", url, accept)).toBe("https://viteplus.dev/");
    },
  );

  it("keeps the installers for clients that accept anything", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/", "*/*")).toBe(
      "https://viteplus.dev/install.sh",
    );
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/ps1", "*/*")).toBe(
      "https://viteplus.dev/install.ps1",
    );
  });

  it.each(["application/xhtml+xml,text/html;q=0.9", "Text/HTML"])(
    "detects text/html in any position and case: %s",
    (accept) => {
      expect(buildViteplusRedirect("vite.plus", "https://vite.plus/", accept)).toBe(
        "https://viteplus.dev/",
      );
    },
  );

  it("keeps the installer for clients that accept other text types", () => {
    expect(buildViteplusRedirect("vite.plus", "https://vite.plus/", "text/plain")).toBe(
      "https://viteplus.dev/install.sh",
    );
  });

  it("ignores browser requests for other hosts", () => {
    expect(
      buildViteplusRedirect("setup.viteplus.dev", "https://setup.viteplus.dev/", "text/html"),
    ).toBeNull();
  });

  it("returns null for the canonical download host", () => {
    expect(buildViteplusRedirect("setup.viteplus.dev", "https://setup.viteplus.dev/")).toBeNull();
  });

  it("returns null for the legacy host (handled by its own middleware)", () => {
    expect(buildViteplusRedirect("vp-setup.void.app", "https://vp-setup.void.app/")).toBeNull();
  });

  it("returns null for localhost during dev", () => {
    expect(buildViteplusRedirect("localhost:5173", "http://localhost:5173/ps1")).toBeNull();
  });

  it("returns null when the host header is missing", () => {
    expect(buildViteplusRedirect(undefined, "https://vite.plus/")).toBeNull();
  });
});

describe("vite.plus middleware", () => {
  async function run(url: string, requestHeaders: Record<string, string>) {
    const request = new Headers(requestHeaders);
    const headers = new Headers({ Vary: "Origin" });
    const next = vi.fn(async () => {});
    const context = {
      req: { url, header: (name: string) => request.get(name) ?? undefined },
      header: (name: string, value: string, options?: { append?: boolean }) =>
        options?.append ? headers.append(name, value) : headers.set(name, value),
      redirect: (location: string, status: number) => {
        headers.set("Location", location);
        return new Response(null, { status, headers });
      },
    } as unknown as Parameters<typeof middleware>[0];
    return { response: await middleware(context, next), next };
  }

  it.each([
    ["a browser", "text/html,*/*;q=0.8", "https://viteplus.dev/"],
    ["curl", "*/*", "https://viteplus.dev/install.sh"],
  ])("redirects %s by its Accept header", async (_client, accept, location) => {
    const { response, next } = await run("https://vite.plus/", { host: "vite.plus", accept });
    expect(response?.status).toBe(302);
    expect(response?.headers.get("Location")).toBe(location);
    expect(response?.headers.get("Vary")).toBe("Origin, Accept");
    expect(next).not.toHaveBeenCalled();
  });

  it("passes requests for other hosts to the next handler", async () => {
    const { response, next } = await run("https://setup.viteplus.dev/", {
      host: "setup.viteplus.dev",
      accept: "text/html",
    });
    expect(response).toBeUndefined();
    expect(next).toHaveBeenCalledOnce();
  });
});
