/* Service worker : met l'application en cache pour qu'elle fonctionne sans internet.
   À chaque nouvelle version, changer CACHE (ex. bq-v2) pour que les appareils récupèrent la mise à jour. */
const CACHE='bq-v1.3.0';
const FILES=['./','index.html','style.css','rules.js','app.js','manifest.webmanifest',
  'icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png',
  'aide/','aide/index.html','aide/img/01-accueil.jpg','aide/img/02-criteres.jpg','aide/img/03-verdict-qrqc.jpg','aide/img/04-plan.jpg','aide/img/05-analyses-vide.jpg','aide/img/06-analyses-exemples.jpg','aide/img/07-similaires.jpg','aide/img/08-entete.jpg','aide/img/10-d2.jpg','aide/img/11-d3.jpg','aide/img/12-ishikawa.jpg','aide/img/13-5pourquoi.jpg','aide/img/14-cause.jpg','aide/img/15-actions.jpg','aide/img/16-efficacite.jpg','aide/img/17-barre.jpg','aide/img/18-statut.jpg','aide/img/19-recherche.jpg','aide/img/20-liste.jpg','aide/img/21-reglages.jpg','aide/img/22-claude.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  // Cache d'abord (hors ligne), réseau en secours
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).catch(()=>r.mode==='navigate'?caches.match('index.html'):undefined)));
});
