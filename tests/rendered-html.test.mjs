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

test("server-renders the natsunote planner", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>なつノート/);
  assert.match(html, /この夏のゴール/);
  assert.match(html, /ぎゃく算プラン/);
  assert.match(html, /宿題を追加して、1日分を自動計算/);
  assert.match(html, /名前を編集/);
  assert.doesNotMatch(html, /codex-preview/);
});

test("includes editable profiles, homework, and reverse planning", async () => {
  const [page, layout] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);

  assert.match(page, /function dailyAmount/);
  assert.match(page, /function saveNames/);
  assert.match(page, /function addHomework/);
  assert.match(page, /function saveGoal/);
  assert.match(page, /localStorage\.setItem/);
  assert.match(page, /type="date"/);
  assert.match(page, /ゴールから逆算して/);
  assert.match(layout, /title: "なつノート/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
});
