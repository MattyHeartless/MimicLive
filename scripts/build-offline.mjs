import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { rangeResponse } from "./service-worker/range-response.mjs";
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const lists = await Promise.all(
    entries.map((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
    ),
  );
  return lists.flat();
}
const files = (await walk("out")).filter(
  (f) =>
    !f.endsWith(".map") &&
    !f.includes("/404") &&
    !f.includes("/_not-found") &&
    !f.endsWith("sw.js"),
);
const urls = files.map((f) => `/${f.slice(4)}`);
urls.push("/", "/play/", "/banco/");
const hash = createHash("sha256");
for (const file of files) hash.update(await readFile(file));
const version = `mimic-${hash.digest("hex").slice(0, 14)}`;
const sw = `const CACHE=${JSON.stringify(version)};const FILES=${JSON.stringify(urls)};
const rangeResponse=${rangeResponse.toString()};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('mimic-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data==='STATUS'&&event.ports[0])event.ports[0].postMessage('READY')});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
    // Online navigation checks for the current application. Offline keeps using
    // the saved document; hashed assets remain cache-first.
    if(event.request.mode==='navigate'){
      try{
        const response=await fetch(event.request);
        if(response.ok){
          event.waitUntil(cache.put(event.request,response.clone()));
          return response;
        }
      }catch{}
    }
    const cached=await cache.match(event.request,{ignoreSearch:true});
    if(cached)return rangeResponse(cached,event.request.headers.get('range'));
    try{return await fetch(event.request)}catch{return new Response('Recurso no disponible sin conexión.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
  }));
});`;
await writeFile("out/sw.js", sw);
console.log(`Offline: ${urls.length} rutas y archivos locales (${version}).`);
