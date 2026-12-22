import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "keyjump",
    permissions: ["storage"],
    description: "Keyboard navigation: press , and type the number of a Hint to click it.",
    // Public half of keys/keyjump.pem (not committed). It pins the extension ID to
    // daenhelkeagndnipkijfnajfimpdmmai on every machine that loads the unpacked build.
    key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuEmTRgPocbqdYr4y2HnUsgNhxOedRsxYCQYLPWmemxg20jCH75xgKbU+36Z7X8fX/Y0rKemBcEbIjQCZpl737mNcylhGtrgG/CwuQq12fNGPyO2DvVIsLlv9LT3Zi+Kb0Qvh93OEwGomWX7Ry3JIiZyYJm+mX0m1BJtRDe0r7Zjx1irbOziJbGn/pUEtpCaZtXrrr4dIY5QMcQBkRzeE11cqYLnhSzgbrlPEHJJEEdxk4EHnMi7eB4CLL68tIAu7XGJUCzwx/hfo7ljeWKSuQkRkIsynHl1VlhrlgwZCqhj//9IYAKGn7UwgjfwJTxKWNLPIFfOpiBA96Wsrcn4hcwIDAQAB",
  },
});
