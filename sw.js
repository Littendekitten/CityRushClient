/* CityRush Client: version-aware immutable vanilla + in-memory MangoMod runtime mixins. */
const ROOT = new URL("./", self.registration.scope);
const MOD_CACHE = "cityrush-mod-library-v1";
const GAME_CONFIGS = {
  "0.1": { path: new URL("game-versions/CityRush-v0.1/CityRush-v0.01.html", ROOT).pathname, source: "game-versions/CityRush-v0.1/CityRush-v0.01.html", patch: "mixin-patches/cityrush-v0.1-runtime.json", patchVersion: "0.1", modPrefix: new URL("game-versions/CityRush-v0.1/mods/", ROOT).pathname },
  "0.2": { path: new URL("game-versions/CityRush-v0.2/CityRush-v0.02.html", ROOT).pathname, source: "game-versions/CityRush-v0.2/CityRush-v0.02.html", patch: "mixin-patches/cityrush-v0.2-runtime.json", patchVersion: "0.2", modPrefix: new URL("game-versions/CityRush-v0.2/mods/", ROOT).pathname },
  "0.2-online": { path: new URL("game-versions/CityRush-v0.2-Online/CityRush-v0.02-Online.html", ROOT).pathname, source: "game-versions/CityRush-v0.2-Online/CityRush-v0.02-Online.html", patch: "mixin-patches/cityrush-v0.2-runtime.json", patchVersion: "0.2", modPrefix: new URL("game-versions/CityRush-v0.2-Online/mods/", ROOT).pathname }
};
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
async function sha256(text) { const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)); return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join(""); }
async function createMangoRuntime(config) {
  const [baseResponse,patchResponse]=await Promise.all([fetch(new Request(new URL(config.source,ROOT).href,{cache:"no-store"})),fetch(new Request(new URL(config.patch,ROOT).href,{cache:"no-store"}))]);
  if(!baseResponse.ok)throw new Error(`Clean game request failed (${baseResponse.status}).`);
  if(!patchResponse.ok)throw new Error(`Runtime patch request failed (${patchResponse.status}).`);
  const [base,patch]=await Promise.all([baseResponse.text(),patchResponse.json()]);
  if(patch.format!=="cityrush-runtime-mixin-patch-v1")throw new Error("Unsupported runtime mixin patch format.");
  if(patch.gameVersion!==config.patchVersion)throw new Error("Runtime patch version mismatch.");
  if(await sha256(base)!==patch.baseSha256)throw new Error("Clean game source hash mismatch; refusing to alter the original game.");
  const lines=base.split("\n");
  for(const op of [...patch.operations].sort((a,b)=>b.start-a.start)){
    if(!Number.isInteger(op.start)||!Number.isInteger(op.delete)||op.start<0||op.start+op.delete>lines.length||!Array.isArray(op.insert))throw new Error("Invalid runtime mixin operation.");
    lines.splice(op.start,op.delete,...op.insert);
  }
  const result=lines.join("\n");
  if(await sha256(result)!==patch.resultSha256)throw new Error("Runtime mixin integrity verification failed.");
  const headers=new Headers(baseResponse.headers);headers.set("Content-Type","text/html; charset=utf-8");headers.set("Cache-Control","no-store");headers.set("X-CityRush-Runtime","mixin-patched-in-memory");headers.delete("Content-Length");headers.delete("Content-Encoding");
  return new Response(result,{status:200,headers});
}
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);if(url.origin!==self.location.origin)return;
  const config=Object.values(GAME_CONFIGS).find(item=>url.pathname===item.path);
  if(config&&event.request.mode==="navigate"){
    if(url.searchParams.get("instance")==="mangomod")event.respondWith(createMangoRuntime(config).catch(error=>new Response(`<!doctype html><meta charset="utf-8"><title>MangoMod runtime error</title><style>body{font:16px system-ui;background:#0d1420;color:#fff;padding:32px}pre{white-space:pre-wrap;color:#ffc47a}</style><h1>Could not prepare MangoMod</h1><p>The original game HTML was left untouched.</p><pre>${String(error?.message||error).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}</pre><p>Deploy all files from the same package and refresh the launcher.</p>`,{status:500,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})));
    return; // Vanilla always receives the exact original HTML file.
  }
  const modPrefix=Object.values(GAME_CONFIGS).some(item=>url.pathname.startsWith(item.modPrefix));
  if(modPrefix&&url.pathname.endsWith(".js"))event.respondWith((async()=>{const cache=await caches.open(MOD_CACHE);return(await cache.match(event.request))||fetch(event.request)})());
});
