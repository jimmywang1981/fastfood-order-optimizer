/**
 * 目前部署的版本（/version.json），給「有新版本」提示比對用。
 * 建置時產生成靜態檔；和 next.config 的 NEXT_PUBLIC_BUILD 用同一個 commit 前 7 碼。
 */
const BUILD = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

export function GET() {
  return Response.json(
    { build: BUILD },
    // 每次都要問到最新的
    { headers: { "Cache-Control": "no-cache, no-store, must-revalidate" } },
  );
}
