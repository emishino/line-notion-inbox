#!/usr/bin/env node
// Notion に受信箱のデータベースを作り、ID を標準出力に1行だけ出す。
//
//   NOTION_TOKEN=... node scripts/create-notion-db.mjs <親ページの URL か ID> [データベース名]
//
// - トークンは環境変数から読む（引数に書かない・画面に出さない）
// - 親ページは、先に Notion のインテグレーションを「接続」しておく
// - 列を変えるときは src/notion.ts も一緒に直す

import { pathToFileURL } from "node:url";

const NOTION = "https://api.notion.com/v1";
const VERSION = "2022-06-28";

/** ページの URL か ID から、32桁の ID を取り出す */
export function pageIdFrom(input) {
  const s = (input ?? "").split(/[?#]/)[0];
  const uuid = s.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi);
  if (uuid) return uuid.at(-1).replace(/-/g, "").toLowerCase();
  const hex = s.match(/(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/gi);
  return hex ? hex.at(-1).toLowerCase() : undefined;
}

export const SCHEMA = {
  タイトル: { title: {} },
  種類: {
    select: {
      options: [
        { name: "テキスト", color: "blue" },
        { name: "画像", color: "green" },
        { name: "ファイル", color: "orange" },
        { name: "位置", color: "purple" },
        { name: "その他", color: "gray" },
      ],
    },
  },
  状態: {
    select: {
      options: [
        { name: "未整理", color: "red" },
        { name: "整理済み", color: "green" },
        { name: "自分で見る", color: "purple" },
        { name: "AIに依頼", color: "orange" },
        { name: "完了", color: "blue" },
        { name: "不要", color: "gray" },
      ],
    },
  },
  済: { checkbox: {} },
  AIへの依頼: { rich_text: {} },
  受信日時: { date: {} },
  URL: { url: {} },
  添付: { files: {} },
  イベントID: { rich_text: {} },
};

async function main() {
  const token = process.env.NOTION_TOKEN;
  const parent = pageIdFrom(process.argv[2]);
  const title = process.argv[3] || "LINE 受信箱";
  if (!token) fail("環境変数 NOTION_TOKEN がありません");
  if (!parent) fail("親ページの URL か ID を1つ目の引数に渡してください");

  const res = await fetch(`${NOTION}/databases`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": VERSION, "Content-Type": "application/json" },
    body: JSON.stringify({
      parent: { type: "page_id", page_id: parent },
      title: [{ type: "text", text: { content: title } }],
      is_inline: false,
      properties: SCHEMA,
    }),
  });
  if (!res.ok) {
    const hint =
      res.status === 401
        ? "（トークンが違う）"
        : res.status === 404
          ? "（親ページにインテグレーションが接続されていない・ID が違う）"
          : res.status === 403
            ? "（インテグレーションに「コンテンツを挿入」の機能が無い）"
            : "";
    fail(`データベースを作れませんでした: HTTP ${res.status}${hint}`);
  }
  const { id } = await res.json();
  process.stdout.write(`${id.replace(/-/g, "")}\n`);
}

function fail(msg) {
  console.error(`❌ ${msg}`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
