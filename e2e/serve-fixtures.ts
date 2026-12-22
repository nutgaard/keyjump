/// <reference types="bun" />
// Serves e2e/fixtures/ over http so the content script (http/https only) runs on them.
const port = Number(process.argv[2] ?? 4317);
const root = new URL("./fixtures/", import.meta.url);

Bun.serve({
  port,
  async fetch(request) {
    const path = new URL(request.url).pathname.replace(/^\/+/, "");
    const file = Bun.file(new URL(path || "index.html", root));
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
  },
});
console.log(`Serving fixtures on http://localhost:${port}`);
