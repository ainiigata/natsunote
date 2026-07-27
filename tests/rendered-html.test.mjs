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
  assert.match(html, /締切から逆算した冒険ルート/);
  assert.match(html, /1日10ページ/);
  assert.match(html, /ここまで.*できた！/);
  assert.match(html, /宿題ぜんぶの実績/);
  assert.match(html, /宿題ぜんぶの進みぐあい/);
  assert.match(html, /宿題の内訳/);
  assert.match(html, /ここまで 27% できた！/);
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
  assert.match(page, /function isPastDeadline/);
  assert.match(page, /function progressHistory/);
  assert.match(page, /function homeworkProgressHistory/);
  assert.match(page, /function saveNames/);
  assert.match(page, /function saveMission/);
  assert.match(page, /function removeMission/);
  assert.match(page, /function saveHomework/);
  assert.match(page, /function saveGoal/);
  assert.match(page, /localStorage\.setItem/);
  assert.match(page, /type="date"/);
  assert.match(page, /REVERSE PLAN/);
  assert.match(page, /mission\.total/);
  assert.match(page, /締切から逆算した冒険ルート/);
  assert.match(page, /ここまで進んだ！/);
  assert.match(page, /じぶんの実績/);
  assert.match(page, /宿題ごとの達成率を同じ重さ/);
  assert.match(page, /今日の作戦を決めよう/);
  assert.match(page, /treasure-reward\.png/);
  assert.match(layout, /title: "なつクエ/);
  assert.match(layout, /openGraph/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
});

test("includes encrypted Firebase family sharing", async () => {
  const [page, family, rules, firebaseConfig] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/firebase-family.ts", import.meta.url), "utf8"),
    readFile(new URL("../firestore.rules", import.meta.url), "utf8"),
    readFile(new URL("../firebase.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /家族で冒険を共有/);
  assert.match(page, /createFamily/);
  assert.match(page, /subscribeFamily/);
  assert.match(page, /const normalizedAmounts = normalizeTodayAmounts/);
  assert.match(family, /AES-GCM/);
  assert.match(family, /natsunote-family-2026/);
  assert.match(family, /元のデータは消えていません/);
  assert.match(rules, /allow list, delete: if false/);
  assert.match(rules, /ciphertext/);
  assert.match(firebaseConfig, /firebase-dist/);
});
