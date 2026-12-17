import { describe, expect, it } from "vite-plus/test";
import { buildReleaseFromTag, detectArch, escapeHtml } from "../routes/index";

describe("detectArch", () => {
  it("defaults to x64 when no query param or user-agent", () => {
    expect(detectArch(undefined, undefined)).toBe("x64");
  });

  it("returns x64 for explicit ?arch=x64", () => {
    expect(detectArch("x64", undefined)).toBe("x64");
  });

  it("returns x64 for ?arch=x86_64", () => {
    expect(detectArch("x86_64", undefined)).toBe("x64");
  });

  it("returns arm64 for ?arch=arm64", () => {
    expect(detectArch("arm64", undefined)).toBe("arm64");
  });

  it("returns arm64 for ?arch=aarch64", () => {
    expect(detectArch("aarch64", undefined)).toBe("arm64");
  });

  it("is case-insensitive for query param", () => {
    expect(detectArch("ARM64", undefined)).toBe("arm64");
    expect(detectArch("X64", undefined)).toBe("x64");
  });

  it("returns null for invalid arch", () => {
    expect(detectArch("x86", undefined)).toBeNull();
    expect(detectArch("mips", undefined)).toBeNull();
  });

  it("detects ARM64 from User-Agent", () => {
    expect(detectArch(undefined, "Mozilla/5.0 (Windows NT 10.0; ARM64) AppleWebKit/537.36")).toBe(
      "arm64",
    );
  });

  it("detects aarch64 from User-Agent", () => {
    expect(detectArch(undefined, "SomeClient/1.0 (aarch64)")).toBe("arm64");
  });

  it("defaults to x64 for typical Windows User-Agent", () => {
    expect(
      detectArch(undefined, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"),
    ).toBe("x64");
  });

  it("defaults to x64 for Windows Edge User-Agent", () => {
    expect(
      detectArch(
        undefined,
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36 Edg/146.0.0.0",
      ),
    ).toBe("x64");
  });

  it("query param takes precedence over User-Agent", () => {
    expect(detectArch("x64", "Mozilla/5.0 (Windows NT 10.0; ARM64) AppleWebKit/537.36")).toBe(
      "x64",
    );
  });
});

describe("escapeHtml", () => {
  it("escapes HTML special characters", () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;",
    );
  });

  it("escapes ampersands", () => {
    expect(escapeHtml("a&b")).toBe("a&amp;b");
  });

  it("escapes a malicious tag used in attribute context", () => {
    const malicious = 'x"><img src=x onerror=alert(1)>';
    const escaped = escapeHtml(malicious);
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).not.toContain('"');
  });
});

describe("buildReleaseFromTag", () => {
  it("accepts stable releases", () => {
    expect(buildReleaseFromTag("v1.2.3")?.tag).toBe("v1.2.3");
  });

  it("constructs download URLs from a tag", () => {
    const result = buildReleaseFromTag("v0.1.17-alpha.0");
    expect(result).toEqual({
      tag: "v0.1.17-alpha.0",
      assets: {
        x64: "https://github.com/voidzero-dev/vite-plus/releases/download/v0.1.17-alpha.0/vp-setup-x86_64-pc-windows-msvc.exe",
        arm64:
          "https://github.com/voidzero-dev/vite-plus/releases/download/v0.1.17-alpha.0/vp-setup-aarch64-pc-windows-msvc.exe",
      },
    });
  });

  it.each([
    "",
    "latest",
    "1.2.3",
    "v1.2",
    "v1.2.3-alpha..1",
    "v1.2.3/other",
    "v1.2.3\\other",
    "v1.2.3%2Fother",
    "v1.2.3?query",
    "v1.2.3#fragment",
    "v1.2.3\r\n",
    "v1.2.3-" + "a".repeat(256),
  ])("rejects invalid release tag %j", (tag) => {
    expect(buildReleaseFromTag(tag)).toBeNull();
  });
});
