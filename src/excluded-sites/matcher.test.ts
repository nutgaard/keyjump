import { describe, expect, it } from "vitest";
import { isExcluded, normaliseSite, toggleExcludedSite } from "./matcher";

describe("isExcluded", () => {
  it("excludes a hostname that is in the list", () => {
    expect(isExcluded("google.com", ["google.com"])).toBe(true);
  });

  it("does not exclude a hostname that is not in the list", () => {
    expect(isExcluded("example.com", ["google.com"])).toBe(false);
    expect(isExcluded("example.com", [])).toBe(false);
  });

  it("excludes subdomains of a listed hostname, at any depth", () => {
    expect(isExcluded("docs.google.com", ["google.com"])).toBe(true);
    expect(isExcluded("a.b.docs.google.com", ["google.com"])).toBe(true);
  });

  it("does not exclude look-alike domains", () => {
    expect(isExcluded("notgoogle.com", ["google.com"])).toBe(false);
    expect(isExcluded("google.com.evil.net", ["google.com"])).toBe(false);
  });

  it("does not exclude a parent domain of a listed hostname", () => {
    expect(isExcluded("google.com", ["docs.google.com"])).toBe(false);
  });

  it("ignores case and a trailing dot in the hostname", () => {
    expect(isExcluded("Docs.Google.COM", ["google.com"])).toBe(true);
    expect(isExcluded("docs.google.com.", ["google.com"])).toBe(true);
  });
});

describe("normaliseSite", () => {
  it.each([
    ["google.com", "google.com"],
    ["Google.COM", "google.com"],
    ["  google.com  ", "google.com"],
    ["https://Docs.Google.com:443/path", "docs.google.com"],
    ["http://figma.com/file/abc?x=1#y", "figma.com"],
    ["docs.google.com:8080", "docs.google.com"],
    ["docs.google.com/document/d/1", "docs.google.com"],
    ["user:pw@example.com", "example.com"],
    ["*.google.com", "google.com"],
    ["google.com.", "google.com"],
    ["localhost", "localhost"],
    ["127.0.0.1:4317", "127.0.0.1"],
  ])("normalises %j to %j", (input, expected) => {
    expect(normaliseSite(input)).toBe(expected);
  });

  it.each(["", "   ", "https://", "not a host", "exa_mple!.com", "..", "chrome://"])(
    "rejects %j",
    (input) => {
      expect(normaliseSite(input)).toBeUndefined();
    },
  );
});

describe("toggleExcludedSite", () => {
  it("adds a hostname that is not excluded", () => {
    expect(toggleExcludedSite(["figma.com"], "docs.google.com")).toEqual(["figma.com", "docs.google.com"]);
  });

  it("removes a hostname that is in the list", () => {
    expect(toggleExcludedSite(["figma.com", "google.com"], "google.com")).toEqual(["figma.com"]);
  });

  it("includes a subdomain again by removing the listed hostnames that exclude it", () => {
    expect(toggleExcludedSite(["google.com", "docs.google.com", "figma.com"], "docs.google.com")).toEqual([
      "figma.com",
    ]);
  });

  it("normalises the hostname it adds", () => {
    expect(toggleExcludedSite([], "Docs.Google.com")).toEqual(["docs.google.com"]);
  });
});
