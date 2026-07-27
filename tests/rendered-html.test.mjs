import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Natsu Quest adventure planner", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>なつクエ/);
  assert.match(html, /NATSU QUEST/);
  assert.match(html, /きょうのミッション/);
  assert.match(html, /ゴールから逆算すると/);
  assert.match(html, /ミッションをつくる/);
  assert.match(html, /宿題を入れる/);
  assert.match(html, /宝箱/);
  assert.doesNotMatch(html, /codex-preview/);
});

test("includes editable missions, profiles, homework, and reverse planning", async () => {
  const [page, layout] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);

  assert.match(page, /function dailyAmount/);
  assert.match(page, /function saveNames/);
  assert.match(page, /function saveMission/);
  assert.match(page, /function removeMission/);
  assert.match(page, /function saveHomework/);
  assert.match(page, /function saveGoal/);
  assert.match(page, /localStorage\.setItem/);
  assert.match(page, /type="date"/);
  assert.match(page, /ゴールから逆算すると/);
  assert.match(page, /treasure-reward\.png/);
  assert.match(layout, /title: "なつクエ/);
  assert.match(layout, /openGraph/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
});
