/* Boussole qualité : application hors ligne.
   Données : localStorage de l'appareil ('bq-cases' = analyses, 'boussole-state' = dernière saisie de la boussole).
   Rien n'est envoyé sur internet. */
{
const VERSION='1.3.0';
const $=id=>document.getElementById(id);
let view=$('view');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const frDate=iso=>{if(!iso)return '';const [y,m,d]=iso.slice(0,10).split('-');return `${d}/${m}/${y}`};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- Stockage ---------- */
const KEY='bq-cases';
let cases=[];
function load(){try{cases=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(cases))cases=[]}catch(e){cases=[]}}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(cases));return true}catch(e){toast("Enregistrement impossible : mémoire pleine ou bloquée. Fais une sauvegarde.");return false}}
function getBState(){try{const v=JSON.parse(localStorage.getItem('boussole-state')||'null');if(v&&v.sit)return Object.assign({},EXAMPLE,v)}catch(e){}return Object.assign({},EXAMPLE)}
function setBState(s){try{localStorage.setItem('boussole-state',JSON.stringify(s))}catch(e){}}
load();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

function blankCase(state){
  const s=Object.assign({},EXAMPLE,state||{});
  return {id:uid(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),
    titre:'',client:'',reference:'',date:today(),statut:'ouvert',tags:'',state:s,cadre:computePlan(s).cadre,
    equipe:'',qqoqcp:{quoi:s.ctx||'',qui:'',ou:'',quand:'',comment:'',combien:''},estpas:'',endiguement:'',
    ishikawa:{effet:'',main:'',matiere:'',methode:'',machine:'',milieu:'',mesure:''},
    pq:{app:['','','','',''],det:['','','','','']},cause:'',preuve:'',
    actions:[{quoi:'',qui:'',quand:'',statut:'à faire'}],critere:'',resultat:'',standards:'',lecons:'',dateCloture:'',commentaire:''};
}
const getPath=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
function setPath(o,p,v){const ks=p.split('.');let a=o;ks.slice(0,-1).forEach(k=>{if(a[k]==null)a[k]={};a=a[k]});a[ks.at(-1)]=v}
function hasContent(c){
  const skip=new Set(['id','createdAt','updatedAt','date','statut','state','cadre']);
  const walk=v=>typeof v==='string'?(v.trim()!==''&&v!=='à faire'):Array.isArray(v)?v.some(walk):v&&typeof v==='object'?Object.values(v).some(walk):false;
  return Object.entries(c).some(([k,v])=>{
    if(skip.has(k))return false;
    if(k==='qqoqcp')return Object.entries(v||{}).some(([q,x])=>!(q==='quoi'&&x===(c.state?.ctx||''))&&walk(x)); // le contexte recopié de la boussole ne compte pas
    return walk(v);
  });
}

/* ---------- Recherche de cas similaires (local, sans IA) ---------- */
const STOP=new Set('les des une un le la de du et en au aux pour par sur dans avec sans pas est sont ont a ce cette ces qui que quoi ou où il elle ils elles on nous vous se sa son ses leur leurs plus moins tres très tout tous toute toutes comme mais donc car lors apres après avant entre chez fait faire etre être avoir été cas lot lots piece pieces pièce pièces client'.split(' ').map(w=>w.normalize('NFD').replace(/[\u0300-\u036f]/g,'')));
function tokens(t){
  return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/)
    .filter(w=>w.length>2&&!STOP.has(w)).map(w=>w.length>4?w.replace(/(s|x)$/,''):w);
}
function caseText(c){
  return [c.titre,c.client,c.tags,c.state&&c.state.ctx,Object.values(c.qqoqcp||{}).join(' '),c.estpas,c.ishikawa&&c.ishikawa.effet,
    c.cause,(c.pq?.app||[]).join(' '),(c.pq?.det||[]).join(' ')].join(' ');
}
const CRIT=['sit','grav','rec','cause','data','ctrl','sect'];
function similar(query,state,excludeId,max=3){
  const pool=cases.filter(c=>c.id!==excludeId&&hasContent(c));
  if(!pool.length)return [];
  const docs=pool.map(c=>tokens(caseText(c)));
  const q=tokens(query);
  const df={};docs.forEach(d=>new Set(d).forEach(w=>df[w]=(df[w]||0)+1));
  const N=docs.length+1;
  const vec=ws=>{const tf={};ws.forEach(w=>tf[w]=(tf[w]||0)+1);const v={};for(const w in tf)v[w]=tf[w]*Math.log(1+N/(1+(df[w]||0)));return v};
  const norm=v=>Math.sqrt(Object.values(v).reduce((a,x)=>a+x*x,0))||1;
  const qv=vec(q),qn=norm(qv);
  return pool.map((c,i)=>{
    const dv=vec(docs[i]);let dot=0;for(const w in qv)if(dv[w])dot+=qv[w]*dv[w];
    const text=q.length?dot/(qn*norm(dv)):0;
    const cs=c.state||{};let m=0,tot=0;CRIT.forEach(k=>{const w=k==='sit'?2:1;tot+=w;if(state&&cs[k]===state[k])m+=w});
    const crit=state?m/tot:0;
    const common=Object.keys(qv).filter(w=>dv[w]);
    const score=q.length?0.65*text+0.35*crit:0.6*crit;
    return {c,score,common};
  }).filter(x=>x.score>=0.25).sort((a,b)=>b.score-a.score).slice(0,max);
}
function simHTML(list){
  if(!list.length)return `<p class="note">Aucun cas proche dans ton historique pour l'instant. Plus tu enregistres d'analyses, plus les suggestions seront justes.</p>`;
  return `<div class="sim">${list.map(({c,score,common})=>{
    const lesson=c.cause||[...(c.pq?.app||[])].reverse().find(x=>x)||'';
    const acts=(c.actions||[]).filter(a=>a.quoi).slice(0,2).map(a=>a.quoi).join(' ; ');
    return `<a class="simc" href="#cas-${esc(c.id)}"><span class="t"><span>${esc(c.titre||'Sans titre')}</span><span class="score">${Math.round(score*100)} % proche</span></span>
      <p>${esc(c.cadre||'')} · ${esc(frDate(c.date))} · <span class="pill ${c.statut==='clos'?'closed':'open'}">${c.statut==='clos'?'Clos':'Ouvert'}</span></p>
      ${lesson?`<p><b>Cause racine :</b> ${esc(lesson)}</p>`:''}${acts?`<p><b>Actions :</b> ${esc(acts)}</p>`:''}
      ${c.resultat?`<p><b>Efficacité :</b> ${esc(c.resultat)}</p>`:''}
      ${common.length?`<p class="small">Mots communs : ${esc(common.slice(0,6).join(', '))}</p>`:''}</a>`}).join('')}</div>`;
}

/* ---------- Rendu du plan ---------- */
function chipsHTML(prefix,state,show){
  const names={sit:'Situation',grav:'Gravité',rec:'Récurrence',cause:'Cause',data:'Données disponibles',ctrl:'Mode de contrôle',sect:'Secteur'};
  return Object.keys(OPTS).map(k=>`<fieldset ${k!=='sit'&&!show.includes(k)?'hidden':''} data-g="${k}"><legend>${names[k]}</legend><div class="chips">${
    OPTS[k].map(([v,l])=>`<input type="radio" name="${prefix}${k}" id="${prefix}${k}-${v}" value="${v}" ${state[k]===v?'checked':''}><label for="${prefix}${k}-${v}">${esc(l)}</label>`).join('')}</div></fieldset>`).join('');
}
function readChips(root,prefix,base){
  const s=Object.assign({},base);
  Object.keys(OPTS).forEach(k=>{const el=root.querySelector(`input[name="${prefix}${k}"]:checked`);if(el)s[k]=el.value});
  return s;
}
function planHTML(r){
  return `<div class="verdict"><span class="k">Cadre recommandé</span><h2>${esc(r.cadre)}</h2><p>${esc(r.why)}</p></div>
  <div class="legend">Niveau qui pilote : <span class="tag lv-Op">Op</span>opérateur, trieur <span class="tag lv-Tech">Tech</span>technicien, ingénieur <span class="tag lv-Mgr">Mgr</span>responsable</div>
  <div class="phases">${r.plan.map(([n,w,st],i)=>`<div class="phase"><div class="num">${i+1}</div><div><h3>${esc(n)} <small>${esc(w)}</small></h3>
    <div class="steps">${st.map(x=>`<div class="step"><div class="t"><strong>${esc(x.tool)}</strong><span class="tag lv-${x.lv}">${x.lv}</span></div><p>${esc(x.what)}</p></div>`).join('')}</div></div></div>`).join('')}</div>
  ${r.traps.length?`<div class="panel"><h3>Pièges à éviter ici</h3><ul class="list">${r.traps.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:''}
  <div class="panel"><h3>Exigences normatives liées</h3>${r.refs.length?r.refs.map(x=>`<div class="ref"><span class="pill ${x.ok?'ok':'no'}">${x.ok?'Vérifié':'Non vérifié'}</span><span>${esc(x.t)}${x.u?` · <a href="${esc(x.u)}" target="_blank" rel="noopener">source</a>`:''}</span></div>`).join(''):`<p class="note">Pas de référentiel sectoriel choisi (secteur « Autre »). Vérifie les exigences propres à ton client.</p>`}
  <p class="note">Délais indicatifs, issus de la pratique : cale-les sur le cahier des charges du client. Les niveaux et le choix des outils sont une recommandation, pas une exigence de norme.</p></div>`;
}
function planText(r){
  const s=r.s;
  let out=`PLAN D'ACTION QUALITÉ\nSituation : ${optLabel('sit',s.sit)}`+r.show.map(k=>` · ${optLabel(k,s[k])}`).join('')+`\n`;
  if(s.ctx)out+=`Contexte : ${s.ctx}\n`;
  out+=`\nCadre : ${r.cadre}\n${r.why}\n`;
  r.plan.forEach(([n,w,st],i)=>{out+=`\n${i+1}. ${n} (${w})\n`;st.forEach(x=>{out+=`   - [${x.lv}] ${x.tool} : ${x.what}\n`})});
  if(r.traps.length){out+=`\nPièges à éviter :\n`;r.traps.forEach(x=>out+=`   - ${x}\n`)}
  return out+`\nDélais indicatifs, à caler sur les exigences du client.`;
}

/* ---------- Vue : Boussole ---------- */
function viewBoussole(){
  const st=getBState();
  view.innerHTML=`<div><h1>Quel outil, quel plan ?</h1><p class="lead">Décris la situation : la boussole choisit le cadre, les outils et le plan d'action. Elle te montre aussi tes cas passés qui ressemblent.</p></div>
  <div class="grid">
    <section class="panel sticky" aria-label="Situation"><form id="bf" class="fields" style="grid-template-columns:minmax(0,1fr)" onsubmit="return false">
      ${chipsHTML('b-',st,SHOW[st.sit])}
      <div class="field"><label class="lbl" for="b-ctx">Contexte en une phrase</label><textarea id="b-ctx" placeholder="Ex. : fissures sur trous métallisés, PCB 8 couches, lot du 24/11">${esc(st.ctx)}</textarea></div>
    </form></section>
    <section style="display:flex;flex-direction:column;gap:18px" aria-live="polite">
      <div class="row"><a class="btn" href="#nouveau">Créer une analyse avec ce plan</a><button type="button" class="ghost" id="b-copy">Copier le plan</button><button type="button" class="ghost" id="b-reset">Revenir à l'exemple</button></div>
      <div class="panel"><h3>Cas similaires dans ton historique</h3><div id="b-sim"></div></div>
      <div id="b-plan" style="display:flex;flex-direction:column;gap:18px"></div>
    </section>
  </div>`;
  const f=$('bf');
  const upd=()=>{
    const s=readChips(f,'b-',getBState());s.ctx=$('b-ctx').value.trim();setBState(s);
    f.querySelectorAll('fieldset[data-g]').forEach(fs=>{const k=fs.dataset.g;if(k!=='sit')fs.hidden=!SHOW[s.sit].includes(k)});
    const r=computePlan(s);$('b-plan').innerHTML=planHTML(r);
    $('b-sim').innerHTML=simHTML(similar(s.ctx,s,null));
    return r;
  };
  f.addEventListener('change',upd);
  let t;$('b-ctx').addEventListener('input',()=>{clearTimeout(t);t=setTimeout(upd,300)});
  $('b-copy').addEventListener('click',()=>copy(planText(upd())));
  $('b-reset').addEventListener('click',()=>{setBState(Object.assign({},EXAMPLE));viewBoussole()});
  upd();
}

/* ---------- Vue : liste des analyses ---------- */
let listQ='',listS='tous';
function viewAnalyses(){
  const open=cases.filter(c=>c.statut!=='clos').length;
  view.innerHTML=`<div class="row" style="justify-content:space-between"><div><h1>Mes analyses</h1><p class="lead">Enregistrées sur cet appareil uniquement. Pense à faire une sauvegarde de temps en temps.</p></div>
    <div class="row"><a class="btn" href="#nouveau">Nouvelle analyse</a><button type="button" class="ghost" id="l-csv">Exporter Excel</button></div></div>
  <div class="stats"><div class="stat"><b>${cases.length}</b><span>analyses</span></div><div class="stat"><b>${open}</b><span>ouvertes</span></div><div class="stat"><b>${cases.length-open}</b><span>closes</span></div>
    <div class="stat"><b>${lateActions()}</b><span>actions en retard</span></div></div>
  ${insightsHTML()}
  <div class="row"><input type="search" id="l-q" placeholder="Rechercher : mot, client, référence, cause…" value="${esc(listQ)}" style="flex:1 1 260px" aria-label="Rechercher">
    <select id="l-s" style="width:auto" aria-label="Statut"><option value="tous">Tous</option><option value="ouvert">Ouverts</option><option value="clos">Clos</option></select></div>
  <div class="cases" id="l-list"></div>`;
  $('l-s').value=listS;
  const draw=()=>{
    const q=tokens(listQ);
    let L=cases.filter(c=>listS==='tous'||(listS==='clos')===(c.statut==='clos'));
    if(q.length){const full=c=>tokens(JSON.stringify(c)).join(' ');L=L.filter(c=>{const t=full(c);return q.every(w=>t.includes(w))})}
    L.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    $('l-list').innerHTML=L.length?L.map(c=>`<a class="case" href="#cas-${esc(c.id)}"><span class="ti">${esc(c.titre||'Sans titre')}</span>
      <span class="pill ${c.statut==='clos'?'closed':'open'}">${c.statut==='clos'?'Clos':'Ouvert'}</span>
      <span class="me">${esc([c.cadre,c.client,c.reference,frDate(c.date)].filter(Boolean).join(' · '))}${c.cause?` · Cause : ${esc(c.cause.slice(0,90))}`:''}</span></a>`).join('')
      :cases.length?`<div class="empty">Aucune analyse ne correspond.</div>`
      :`<div class="empty"><p>Aucune analyse pour l'instant.</p><p class="row" style="justify-content:center;margin-top:12px"><a class="btn" href="#nouveau">Créer la première</a><button type="button" class="ghost" id="l-demo">Charger 3 exemples</button></p></div>`;
    const d=$('l-demo');if(d)d.addEventListener('click',()=>{loadDemo();viewAnalyses()});
  };
  $('l-q').addEventListener('input',e=>{listQ=e.target.value;draw()});
  $('l-s').addEventListener('change',e=>{listS=e.target.value;draw()});
  $('l-csv').addEventListener('click',exportCSV);
  draw();
}
function lateActions(){const t=today();return cases.reduce((n,c)=>n+(c.actions||[]).filter(a=>a.quoi&&a.quand&&a.quand<t&&a.statut!=='fait').length,0)}
function insightsHTML(){
  const withC=cases.filter(hasContent);
  if(withC.length<2)return '';
  const fam={main:"Main-d'œuvre",matiere:'Matière',methode:'Méthode',machine:'Machine',milieu:'Milieu',mesure:'Mesure'};
  const cnt=Object.keys(fam).map(k=>[fam[k],withC.filter(c=>(c.ishikawa?.[k]||'').trim()).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  const sits={};withC.forEach(c=>{const l=optLabel('sit',c.state?.sit);if(l)sits[l]=(sits[l]||0)+1});
  const topS=Object.entries(sits).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const tags={};withC.forEach(c=>String(c.tags||'').split(/[,;]/).map(x=>x.trim().toLowerCase()).filter(Boolean).forEach(t=>tags[t]=(tags[t]||0)+1));
  const topT=Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const max=Math.max(1,...cnt.map(x=>x[1]));
  return `<div class="panel"><h3>Ce que disent tes analyses</h3>
    ${cnt.length?`<div><p class="lbl">Familles Ishikawa les plus citées</p>${cnt.map(([l,n])=>`<div class="row small" style="flex-wrap:nowrap"><span style="width:8.5em">${l}</span><span style="flex:1;background:var(--accent-soft);border-radius:4px"><span style="display:block;height:12px;border-radius:4px;background:var(--accent);width:${Math.round(n/max*100)}%"></span></span><span style="width:2em;text-align:right">${n}</span></div>`).join('')}</div>`:''}
    ${topS.length?`<p class="small"><b>Situations les plus fréquentes :</b> ${esc(topS.map(([l,n])=>`${l} (${n})`).join(', '))}</p>`:''}
    ${topT.length?`<p class="small"><b>Mots-clés récurrents :</b> ${esc(topT.map(([l,n])=>`${l} (${n})`).join(', '))}</p>`:''}</div>`;
}

/* ---------- Vue : fiche d'analyse ---------- */
const SECS=[
  ['sit','Situation et plan recommandé','Boussole'],
  ['d1','Équipe','D1'],['d2','Description du problème','D2'],['d3','Endiguement','D3'],
  ['ish','Ishikawa (6M)','D4'],['pq','5 Pourquoi','D4'],['cr','Cause racine démontrée','D4'],
  ['act','Actions correctives','D5'],['eff','Efficacité','D6'],['per','Pérennisation','D7'],['clo','Clôture','D8']
];
const SECF={d1:['equipe'],d2:['qqoqcp','estpas'],d3:['endiguement'],ish:['ishikawa'],pq:['pq'],cr:['cause','preuve'],act:['actions'],eff:['critere','resultat'],per:['standards','lecons'],clo:['dateCloture','commentaire']};
let cur=null,saveT=null;
const ta=(k,label,ph,c)=>`<div class="field"><label class="lbl" for="f-${k}">${label}</label><textarea id="f-${k}" data-k="${k}" placeholder="${esc(ph||'')}">${esc(getPath(c,k))}</textarea></div>`;
const tx=(k,label,ph,c,type='text')=>`<div class="field"><label class="lbl" for="f-${k}">${label}</label><input type="${type}" id="f-${k}" data-k="${k}" value="${esc(getPath(c,k))}" placeholder="${esc(ph||'')}"></div>`;
function secBody(id,c){
  switch(id){
    case 'sit':return `<div class="fields" style="grid-template-columns:minmax(0,1fr)">${chipsHTML('c-',c.state,SHOW[c.state.sit])}</div>
      <details><summary class="btn ghost" style="width:max-content">Voir le plan recommandé</summary><div id="c-plan" style="display:flex;flex-direction:column;gap:14px;margin-top:12px">${planHTML(computePlan(c.state))}</div></details>`;
    case 'd1':return ta('equipe','Pilote et membres','Pilote : … / Production, qualité, méthodes, terrain',c);
    case 'd2':return `<div class="fields">${[['quoi','Quoi ? (le défaut, en faits)'],['qui','Qui ? (qui détecte, qui est touché)'],['ou','Où ? (ligne, poste, client)'],['quand','Quand ? (date, équipe, lot)'],['comment','Comment ? (détecté comment)'],['combien','Combien ? (quantité, taux, coût)']].map(([k,l])=>ta('qqoqcp.'+k,l,'',c)).join('')}</div>
      ${ta('estpas',"Est / N'est pas",'Le défaut EST sur… / il N\u2019EST PAS sur…',c)}`;
    case 'd3':return ta('endiguement','Actions immédiates','Stocks bloqués, tri 100 % : quantités triées / rejetées, lieux (interne, transit, client)',c);
    case 'ish':return `${tx('ishikawa.effet','Effet étudié (la tête du poisson)','',c)}<div class="fields">${[['main',"Main-d'œuvre"],['matiere','Matière'],['methode','Méthode'],['machine','Machine'],['milieu','Milieu'],['mesure','Mesure']].map(([k,l])=>ta('ishikawa.'+k,l,'Une cause par ligne',c)).join('')}</div>`;
    case 'pq':return `<div class="chains">${[['app','Pourquoi le défaut est-il apparu ?'],['det',"Pourquoi n'a-t-il pas été détecté ?"]].map(([k,l])=>`<div class="field"><span class="lbl">${l}</span>${[0,1,2,3,4].map(i=>`<div class="why"><span>P${i+1}</span><input type="text" id="f-pq-${k}-${i}" data-k="pq.${k}.${i}" value="${esc(c.pq[k][i])}" aria-label="${l} ${i+1}"></div>`).join('')}</div>`).join('')}</div>
      <p class="note">S'arrêter sur une cause sur laquelle on peut agir. « Erreur opérateur » n'est pas une cause racine.</p>`;
    case 'cr':return `${ta('cause','Cause racine retenue','',c)}${ta('preuve','Preuve (démontrer plutôt que supposer)','Défaut reproduit en activant la cause / disparu en la supprimant, données…',c)}`;
    case 'act':return `<div class="acts" id="c-acts">${c.actions.map((a,i)=>`<div class="act">
      <div class="field what"><label class="lbl" for="f-a${i}q">Action ${i+1}</label><input type="text" id="f-a${i}q" data-k="actions.${i}.quoi" value="${esc(a.quoi)}" placeholder="Poka-Yoke, standard, formation…"></div>
      <div class="field"><label class="lbl" for="f-a${i}w">Qui</label><input type="text" id="f-a${i}w" data-k="actions.${i}.qui" value="${esc(a.qui)}"></div>
      <div class="field"><label class="lbl" for="f-a${i}d">Échéance</label><input type="date" id="f-a${i}d" data-k="actions.${i}.quand" value="${esc(a.quand)}"></div>
      <div class="field"><label class="lbl" for="f-a${i}s">Statut</label><select id="f-a${i}s" data-k="actions.${i}.statut">${['à faire','en cours','fait'].map(o=>`<option ${a.statut===o?'selected':''}>${o}</option>`).join('')}</select></div>
      <button type="button" class="ghost mini" data-del="${i}" aria-label="Supprimer l'action ${i+1}">Retirer</button></div>`).join('')}</div>
      <button type="button" class="ghost" id="c-add" style="width:max-content">Ajouter une action</button>`;
    case 'eff':return `${ta('critere','Critère de clôture fixé à l\u2019avance','Ex. : zéro défaut sur 3 lots ou 4 semaines',c)}${ta('resultat','Résultat constaté','Taux avant / après, période observée',c)}`;
    case 'per':return `${ta('standards','Standards mis à jour','AMDEC, plan de surveillance, instruction de poste, audit de poste…',c)}${ta('lecons','Leçons apprises','À déployer sur les produits, lignes ou sites similaires',c)}`;
    case 'clo':return `${tx('dateCloture','Date de clôture','',c,'date')}${ta('commentaire','Commentaire de clôture','Validation client, reconnaissance de l\u2019équipe',c)}`;
  }
}
function filled(id,c){
  if(id==='sit')return true;
  const walk=v=>typeof v==='string'?(v.trim()!==''&&v!=='à faire'):Array.isArray(v)?v.some(walk):v&&typeof v==='object'?Object.values(v).some(walk):false;
  return SECF[id].some(k=>id==='act'?c.actions.some(a=>a.quoi.trim()):walk(c[k]));
}
function viewCase(id,isNew){
  const c=cases.find(x=>x.id===id);
  if(!c){view.innerHTML=`<div class="empty"><p>Cette analyse n'existe pas ou plus.</p><p style="margin-top:12px"><a class="btn" href="#analyses">Retour à la liste</a></p></div>`;return}
  cur=c;
  if(!c.pq)c.pq={app:['','','','',''],det:['','','','','']};
  if(!c.actions||!c.actions.length)c.actions=[{quoi:'',qui:'',quand:'',statut:'à faire'}];
  const openSet=new Set(isNew?['sit','d2']:[]);
  view.innerHTML=`<div class="row no-print" style="justify-content:space-between"><a href="#analyses">← Mes analyses</a><span class="pill ${c.statut==='clos'?'closed':'open'}" id="c-pill">${c.statut==='clos'?'Clos':'Ouvert'}</span></div>
  <div class="panel">
    ${tx('titre','Titre de l\u2019analyse','Ex. : Fissures trous métallisés – carte RF',c)}
    <div class="fields">${tx('client','Client','',c)}${tx('reference','Référence (n° réclamation, pièce…)','',c)}${tx('date','Date d\u2019ouverture','',c,'date')}
      <div class="field"><label class="lbl" for="f-statut">Statut</label><select id="f-statut" data-k="statut"><option value="ouvert">Ouvert</option><option value="clos">Clos</option></select></div></div>
    ${tx('tags','Mots-clés (séparés par des virgules)','PCB, trou métallisé, coupe',c)}
    <p class="small muted">Cadre : <b id="c-cadre">${esc(c.cadre)}</b></p>
  </div>
  <div class="panel"><h3>Cas similaires dans ton historique</h3><div id="c-sim"></div></div>
  ${SECS.map(([sid,title,tag])=>`<details class="sec" data-sec="${sid}" ${openSet.has(sid)?'open':''}><summary><span class="dot ${filled(sid,c)?'full':''}" id="dot-${sid}"></span>${title} <span class="dtag">${tag}</span></summary><div class="body" id="sb-${sid}">${secBody(sid,c)}</div></details>`).join('')}
  <div class="panel no-print" id="ai"><h3>Demander à Claude</h3>
    <p class="small muted">La fiche part avec ta consigne dans l'app Claude, sur ton abonnement. Il faut internet.</p>
    <div class="field"><label class="lbl" for="ai-ask">Ce que tu veux</label><select id="ai-ask">${ASKS.map((a,i)=>`<option value="${i}">${esc(a[0])}</option>`).join('')}</select></div>
    <div class="field"><label class="lbl" for="ai-more">Précision (facultatif)</label><input type="text" id="ai-more" placeholder="Ex. : le client exige une réponse sous 10 jours"></div>
    <label class="row small" style="gap:8px;cursor:pointer"><input type="checkbox" id="ai-anon" checked style="width:20px;height:20px"> Retirer le client et la référence</label>
    <p class="note">Le contenu est envoyé à Anthropic. Pour des données sensibles (défense, client), vérifie d'abord ce que ton entreprise autorise.</p>
    <div class="row"><button type="button" id="ai-go">Copier et ouvrir Claude</button><span class="small muted" id="ai-st"></span></div>
  </div>
  <div class="savebar no-print"><button type="button" id="c-print">PDF</button><button type="button" class="ghost" id="c-copy">Copier</button><button type="button" class="ghost" id="c-json">Partager</button><button type="button" class="danger" id="c-del">Supprimer</button><span class="saved" id="c-saved">Enregistré</span></div>`;
  $('f-statut').value=c.statut;
  const sim=()=>{$('c-sim').innerHTML=simHTML(similar(caseText(c),c.state,c.id))};
  sim();
  const touch=()=>{c.updatedAt=new Date().toISOString();$('c-saved').textContent='Enregistrement…';clearTimeout(saveT);saveT=setTimeout(()=>{if(persist())$('c-saved').textContent='Enregistré';sim()},400)};
  view.addEventListener('input',e=>{
    const k=e.target.dataset.k;if(!k)return;
    setPath(c,k,e.target.value);
    if(k==='statut'){$('c-pill').className='pill '+(c.statut==='clos'?'closed':'open');$('c-pill').textContent=c.statut==='clos'?'Clos':'Ouvert';if(c.statut==='clos'&&!c.dateCloture){c.dateCloture=today();const d=$('f-dateCloture');if(d)d.value=c.dateCloture}}
    const sec=e.target.closest('details.sec');if(sec){const d=$('dot-'+sec.dataset.sec);if(d)d.classList.toggle('full',filled(sec.dataset.sec,c))}
    touch();
  });
  view.addEventListener('change',e=>{
    if(e.target.name&&e.target.name.startsWith('c-')){
      c.state=readChips($('sb-sit'),'c-',c.state);const r=computePlan(c.state);c.cadre=r.cadre;$('c-cadre').textContent=r.cadre;
      $('sb-sit').querySelectorAll('fieldset[data-g]').forEach(fs=>{const k=fs.dataset.g;if(k!=='sit')fs.hidden=!SHOW[c.state.sit].includes(k)});
      $('c-plan').innerHTML=planHTML(r);touch();
    }
  });
  const redrawActs=()=>{$('sb-act').innerHTML=secBody('act',c);$('dot-act').classList.toggle('full',filled('act',c))};
  view.addEventListener('click',e=>{
    if(e.target.id==='c-add'){c.actions.push({quoi:'',qui:'',quand:'',statut:'à faire'});redrawActs();touch();const L=c.actions.length-1;$('f-a'+L+'q').focus()}
    else if(e.target.dataset.del!=null){c.actions.splice(+e.target.dataset.del,1);if(!c.actions.length)c.actions.push({quoi:'',qui:'',quand:'',statut:'à faire'});redrawActs();touch()}
  });
  $('c-print').addEventListener('click',()=>printCase(c));
  $('c-copy').addEventListener('click',()=>copy(caseTextFull(c)));
  $('c-json').addEventListener('click',()=>shareFile(fileName(c,'txt'),'text/plain',caseTextFull(c)));
  $('ai-go').addEventListener('click',()=>askClaude(c));
  const del=$('c-del');
  del.addEventListener('click',()=>{
    if(del.dataset.armed){cases=cases.filter(x=>x.id!==c.id);persist();cur=null;toast('Analyse supprimée');location.hash='#analyses';return}
    del.dataset.armed='1';del.textContent='Confirmer la suppression';setTimeout(()=>{if(del.isConnected){delete del.dataset.armed;del.textContent='Supprimer'}},4000);
  });
  if(isNew)setTimeout(()=>$('f-titre').focus(),50);
}
/* ---------- Passer la main à Claude (abonnement de l'utilisateur, pas d'API) ---------- */
const ASKS=[
  ["Challenger ma cause racine (D4)","Joue le rôle d'un auditeur qualité exigeant. Challenge mon analyse des causes (D4) : la cause racine est-elle démontrée ou seulement supposée ? Les deux chaînes de 5 pourquoi (apparition et non-détection) tiennent-elles ? Qu'est-ce qui manque comme preuve ? Liste les points faibles par ordre d'importance."],
  ["Vérifier mes actions (D5-D6)","Vérifie mes actions correctives : traitent-elles la cause racine et la non-détection, ou seulement le symptôme ? Y a-t-il un détrompeur possible ? Le critère d'efficacité est-il mesurable et fixé à l'avance ? Propose des améliorations concrètes."],
  ["Relire tout le 8D","Relis ce 8D comme un client exigeant le ferait. Pour chaque discipline D1 à D8, dis ce qui est solide, ce qui manque et ce qu'il faut corriger avant d'envoyer."],
  ["Proposer d'autres causes possibles","À partir de la description (QQOQCP, Est / N'est pas) et de l'Ishikawa, propose des causes possibles que j'ai pu oublier, classées par famille 6M, et pour chacune un moyen simple de la confirmer ou de l'écarter."],
  ["Rédiger la réponse au client","Rédige une réponse claire et factuelle au client à partir de ce 8D : problème, endiguement, cause racine démontrée, actions avec dates, vérification de l'efficacité. Ton professionnel, sans jargon inutile."],
  ["Quelles normes s'appliquent ?","Quelles exigences normatives s'appliquent à ce cas (EN 9100, IPC, IATF, ECSS, ISO 22163 selon le secteur) ? Cite les sources et dis clairement ce que tu n'as pas pu vérifier."]
];
function askClaude(c){
  if(!navigator.onLine){toast('Pas de connexion : Claude a besoin d\u2019internet.');return}
  const [,ask]=ASKS[+$('ai-ask').value||0];
  const more=$('ai-more').value.trim();
  const src=$('ai-anon').checked?Object.assign({},c,{client:'',reference:''}):c;
  const txt=`${ask}${more?`\nPrécision : ${more}`:''}\nRéponds en français, de façon courte et lisible sur téléphone. Distingue les faits, les estimations et ton avis.\n\n---\n${caseTextFull(src)}`;
  const st=$('ai-st');
  const open=()=>{const url=txt.length<6000?'https://claude.ai/new?q='+encodeURIComponent(txt):'https://claude.ai/new';window.open(url,'_blank','noopener');
    st.textContent=txt.length<6000?'Fiche copiée. Si elle n\u2019apparaît pas dans Claude, colle-la.':'Fiche copiée : colle-la dans Claude.'};
  try{navigator.clipboard.writeText(txt).then(open,open)}catch(e){open()}
}
function fileName(c,ext){return `${(c.titre||'analyse').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w-]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'analyse'}.${ext}`}
function caseTextFull(c){
  const L=[];const add=(t,v)=>{if(v&&String(v).trim())L.push(`${t} : ${v}`)};
  L.push(`ANALYSE QUALITÉ – ${c.titre||'Sans titre'}`);
  add('Client',c.client);add('Référence',c.reference);add('Ouverte le',frDate(c.date));add('Statut',c.statut==='clos'?'Clos':'Ouvert');add('Cadre',c.cadre);add('Mots-clés',c.tags);
  const s=c.state;L.push(`Situation : ${optLabel('sit',s.sit)}`+(SHOW[s.sit]||[]).map(k=>` · ${optLabel(k,s[k])}`).join(''));
  const H=t=>L.push('',t.toUpperCase());
  H('D1 Équipe');add('Équipe',c.equipe);
  H('D2 Description');Object.entries({quoi:'Quoi',qui:'Qui',ou:'Où',quand:'Quand',comment:'Comment',combien:'Combien'}).forEach(([k,l])=>add(l,c.qqoqcp[k]));add("Est / N'est pas",c.estpas);
  H('D3 Endiguement');add('Actions immédiates',c.endiguement);
  H('D4 Analyse des causes');add('Effet',c.ishikawa.effet);[['main',"Main-d'œuvre"],['matiere','Matière'],['methode','Méthode'],['machine','Machine'],['milieu','Milieu'],['mesure','Mesure']].forEach(([k,l])=>add(l,c.ishikawa[k]));
  c.pq.app.forEach((v,i)=>add(`Apparition P${i+1}`,v));c.pq.det.forEach((v,i)=>add(`Non-détection P${i+1}`,v));add('Cause racine',c.cause);add('Preuve',c.preuve);
  H('D5 Actions');c.actions.filter(a=>a.quoi).forEach((a,i)=>L.push(`${i+1}. ${a.quoi}`+(a.qui?` – ${a.qui}`:'')+(a.quand?` – ${frDate(a.quand)}`:'')+` – ${a.statut}`));
  H('D6 Efficacité');add('Critère',c.critere);add('Résultat',c.resultat);
  H('D7 Pérennisation');add('Standards mis à jour',c.standards);add('Leçons apprises',c.lecons);
  H('D8 Clôture');add('Date',frDate(c.dateCloture));add('Commentaire',c.commentaire);
  return L.join('\n');
}
function printCase(c){
  let p=$('print');if(!p){p=document.createElement('div');p.id='print';p.className='print-only';document.body.appendChild(p)}
  p.innerHTML=`<pre style="white-space:pre-wrap;font:11pt/1.45 var(--f-body)">${esc(caseTextFull(c))}</pre>`;
  document.body.classList.add('printing');
  try{window.print()}catch(e){toast("Impression indisponible ici : utilise « Copier en texte ».")}
  setTimeout(()=>document.body.classList.remove('printing'),500);
}

/* ---------- Export, sauvegarde ---------- */
function download(name,mime,text){
  try{const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('Fichier créé : '+name)}
  catch(e){toast('Téléchargement impossible ici.')}
}
async function shareFile(name,mime,text){
  try{const f=new File([text],name,{type:mime});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return}}catch(e){if(e&&e.name==='AbortError')return}
  download(name,mime,text);
}
function exportCSV(){
  const cols=[['Titre',c=>c.titre],['Client',c=>c.client],['Référence',c=>c.reference],['Ouverte le',c=>frDate(c.date)],['Statut',c=>c.statut],['Cadre',c=>c.cadre],
    ['Situation',c=>optLabel('sit',c.state?.sit)],['Gravité',c=>optLabel('grav',c.state?.grav)],['Mots-clés',c=>c.tags],['Problème (quoi)',c=>c.qqoqcp?.quoi],
    ['Cause racine',c=>c.cause],['Preuve',c=>c.preuve],['Actions',c=>(c.actions||[]).filter(a=>a.quoi).map(a=>`${a.quoi} (${a.qui||'?'}, ${frDate(a.quand)||'?'}, ${a.statut})`).join(' | ')],
    ['Efficacité',c=>c.resultat],['Clôturée le',c=>frDate(c.dateCloture)]];
  const q=v=>`"${String(v??'').replace(/"/g,'""').replace(/\r?\n/g,' ')}"`;
  const csv='\ufeff'+[cols.map(x=>q(x[0])).join(';'),...cases.map(c=>cols.map(x=>q(x[1](c))).join(';'))].join('\r\n');
  shareFile(`analyses-qualite-${today()}.csv`,'text/csv',csv);
}
function backup(){
  localStorage.setItem('bq-last-backup',new Date().toISOString());
  shareFile(`boussole-sauvegarde-${today()}.json`,'application/json',JSON.stringify({app:'boussole-qualite',version:VERSION,date:new Date().toISOString(),cases},null,1));
}
function restore(file){
  const r=new FileReader();
  r.onload=()=>{try{
    const d=JSON.parse(r.result);const list=Array.isArray(d)?d:d.cases;if(!Array.isArray(list))throw 0;
    let add=0,upd=0;
    list.forEach(x=>{if(!x||!x.id)return;const i=cases.findIndex(c=>c.id===x.id);const y=Object.assign(blankCase(x.state),x);
      if(i<0){cases.push(y);add++}else if((x.updatedAt||'')>(cases[i].updatedAt||'')){cases[i]=y;upd++}});
    persist();toast(`${add} analyse(s) ajoutée(s), ${upd} mise(s) à jour`);route();
  }catch(e){toast("Ce fichier n'est pas une sauvegarde de la Boussole.")}};
  r.readAsText(file);
}
function loadDemo(){
  // Exemples pédagogiques anonymisés : cartes électroniques, secteur défense.
  const a=blankCase({sit:'interne',grav:'majeure',rec:'deja',cause:'pistes',data:'mesures',ctrl:'mesure',sect:'defense'});
  Object.assign(a,{titre:'Exemple – Fissures d\u2019angle (corner cracks) sur trous métallisés, PCB RF 8 couches',client:'Donneur d\u2019ordre défense',reference:'EX-PCB-01',tags:'PCB, trou métallisé, corner crack, coupe, métallisation, fournisseur',
    equipe:'Pilote : qualité fournisseurs. Membres : laboratoire coupes, achats, fournisseur PCB (procédé de métallisation).',
    qqoqcp:{quoi:'Fissures dans les angles de fin de séquence des trous métallisés borgnes (séquences 2-3, 1-4, 5-8), vues en coupe',qui:'Détecté au laboratoire lors de la lecture des coupes de réception',ou:'Coupes métallographiques des panneaux du lot, après 3 chocs thermiques à 287 °C',quand:'Plusieurs lots consécutifs du même fournisseur',comment:'Lecture des coupes au microscope ×50 et ×100',combien:'Fissure ≥ 50 % de l\u2019épaisseur sur 5 coupes sur 8'},
    estpas:'EST dans les angles des trous borgnes. N\u2019EST PAS sur les trous traversants ni sur les coupes non soumises aux chocs thermiques.',
    endiguement:'Lots bloqués. Mesure de l\u2019épaisseur résiduelle X sur chaque fissure ≥ 50 % : refus si X < 10 µm. Lecture d\u2019une 2e rangée de coupons en cas de doute.',
    ishikawa:{effet:'Fissures d\u2019angle sur trous métallisés',main:'',matiere:'Ductilité du cuivre électrolytique insuffisante',methode:'Pas de suivi analytique de la concentration du bain de cuivre',machine:'',milieu:'Dilatation du stratifié pendant les chocs thermiques',mesure:'Lecture à ×50 seulement : fissures fines difficiles à voir'},
    pq:{app:['Le cuivre se fissure dans les angles sous contrainte thermique','Le dépôt de cuivre est trop cassant','La concentration de brillanteur du bain est trop haute','Le bain n\u2019est pas analysé à fréquence fixe',''],det:['Le défaut n\u2019apparaît qu\u2019après chocs thermiques','Le fournisseur ne fait pas de coupe après chocs avant livraison','Son plan de surveillance ne l\u2019exige pas','','']},
    cause:'Concentration de brillanteur du bain de cuivre électrolytique trop élevée chez le fournisseur : dépôt cassant dans les angles',
    preuve:'Panneaux refaits avec bain recalé (brillanteur < 0,5 mg/l) : 0 fissure ≥ 50 % sur 8 coupes après 3 chocs thermiques, contre 5 sur 8 avant.',
    actions:[{quoi:'8D demandé au fournisseur : suivi analytique du bain de cuivre avec seuil de brillanteur',qui:'Qualité fournisseurs',quand:'2026-10-15',statut:'fait'},{quoi:'Coupe après 3 chocs thermiques ajoutée au contrôle fournisseur avant livraison',qui:'Fournisseur',quand:'2026-10-30',statut:'fait'},{quoi:'Lecture des angles à ×100 ajoutée à la check-list de contrôle',qui:'Laboratoire',quand:'2026-10-20',statut:'fait'}],
    critere:'Aucune fissure ≥ 50 % sur les coupes de 3 lots consécutifs',resultat:'0 fissure ≥ 50 % sur 3 lots (24 coupes)',standards:'Check-list de contrôle des coupes mise à jour (lecture ×100 des angles)',lecons:'Demander le suivi des bains chimiques dans le plan de surveillance de chaque fournisseur de PCB',statut:'clos',dateCloture:'2026-11-20',commentaire:'Clôture validée avec le donneur d\u2019ordre'});
  const b=blankCase({sit:'interne',grav:'majeure',rec:'premiere',cause:'pistes',data:'mesures',ctrl:'mixte',sect:'defense'});
  Object.assign(b,{titre:'Exemple – Arrachement du substrat aux lamages, PCB RF',client:'Donneur d\u2019ordre défense',reference:'EX-PCB-02',tags:'PCB, lamage, usinage, substrat, fournisseur',
    qqoqcp:{quoi:'Arrachements de substrat et de fibres au bord des découpes de lamage ; cuivre nu visible le long des bords',qui:'Contrôle de réception',ou:'Lamages des circuits position 1 de chaque panneau',quand:'Premier lot d\u2019un nouveau fournisseur',comment:'Contrôle visuel puis mesure au microscope numérique',combien:'4 PCB sur 24 ; reste d\u2019isolant mesuré 31,5 µm pour 50 µm minimum'},
    estpas:'EST sur la position 1 de chaque panneau. N\u2019EST PAS sur les positions 2 à 6.',
    endiguement:'4 PCB isolés et rebutés. Contrôle à 100 % des lamages sur le reste du lot.',
    ishikawa:{effet:'Arrachement du substrat aux lamages',main:'',matiere:'Substrat PTFE chargé, sensible à l\u2019usinage',methode:'Paramètres d\u2019usinage non adaptés à ce substrat',machine:'Fraise usée en début de panneau',milieu:'',mesure:'Reste d\u2019isolant non mesuré par le fournisseur'},
    cause:'',actions:[{quoi:'Demander un 8D au fournisseur (usure d\u2019outil, paramètres d\u2019usinage)',qui:'Qualité fournisseurs',quand:'2026-12-10',statut:'en cours'}],critere:'Reste d\u2019isolant ≥ 50 µm sur 100 % des lamages de 3 lots'});
  const c=blankCase({sit:'desaccord',grav:'majeure',sect:'defense'});
  Object.assign(c,{titre:'Exemple – Contrôleurs pas d\u2019accord sur les joints brasés',client:'Donneur d\u2019ordre défense',reference:'EX-CEM-03',tags:'carte électronique, brasure, IPC-A-610, classe 3, MSA attributs',
    qqoqcp:{quoi:'Taux de refus de 1 % à 7 % selon le contrôleur sur les mêmes cartes (mouillage et remplissage des trous traversants)',qui:'Contrôle visuel après brasage',ou:'Poste d\u2019inspection optique',quand:'Depuis l\u2019arrivée de 2 nouveaux contrôleurs',comment:'Écart vu au recontrôle',combien:'3 contrôleurs sur 5'},
    ishikawa:{effet:'Jugements différents sur les joints brasés',main:'Formation au critère inégale',matiere:'',methode:'Critère de remplissage des trous mal connu (classe 3)',machine:'',milieu:'Grossissement différent selon le poste',mesure:'Pas de photos de référence acceptable / refus'},
    cause:'Critère d\u2019acceptation classe 3 mal connu et pas de références visuelles au poste',actions:[{quoi:'Catalogue photo acceptable / défaut selon IPC-A-610 classe 3, validé par le donneur d\u2019ordre',qui:'Qualité',quand:'2026-12-20',statut:'en cours'},{quoi:'MSA attributs sur 30 cartes connues, puis habilitation',qui:'Qualité',quand:'2027-01-10',statut:'à faire'}],critere:'Accord entre contrôleurs ≥ 90 % en MSA attributs'});
  cases.push(a,b,c);persist();toast('3 exemples ajoutés');
}

/* ---------- Vue : réglages ---------- */
function viewReglages(){
  let size=0;try{size=(localStorage.getItem(KEY)||'').length}catch(e){}
  const last=localStorage.getItem('bq-last-backup');
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  view.innerHTML=`<h1>Réglages</h1>
  <div class="panel"><h3>Mes données</h3>
    <p>${cases.length} analyse(s), ${Math.max(1,Math.round(size/1024))} Ko sur cet appareil. Dernière sauvegarde : <b>${last?frDate(last)+' à '+last.slice(11,16).replace(':','h')+' (UTC)':'jamais'}</b>.</p>
    <p class="note">Les données restent sur cet appareil, rien ne part sur internet. Elles ne passent pas toutes seules du téléphone au PC : sauvegarde sur l'un, puis restaure sur l'autre (par mail, câble ou OneDrive).</p>
    <div class="row"><button type="button" id="r-save">Sauvegarder (fichier)</button><label class="btn ghost" for="r-file">Restaurer une sauvegarde</label><input type="file" id="r-file" accept=".json,application/json" hidden>
      <button type="button" class="ghost" id="r-csv">Exporter Excel (CSV)</button><button type="button" class="danger" id="r-wipe">Tout effacer</button></div>
  </div>
  <div class="panel"><h3>Apparence</h3><div class="field" style="max-width:260px"><label class="lbl" for="r-theme">Thème</label><select id="r-theme"><option value="">Automatique</option><option value="light">Clair</option><option value="dark">Sombre</option></select></div></div>
  <div class="panel"><h3>Installer l'application ${standalone?'<span class="pill ok">Installée</span>':''}</h3>
    <p class="lbl">Android (Chrome)</p><ol class="steps-install"><li>Ouvre l'adresse de l'app dans Chrome.</li><li>Menu ⋮, puis « Installer l'application » (ou « Ajouter à l'écran d'accueil »).</li></ol>
    <p class="lbl">iPhone (Safari)</p><ol class="steps-install"><li>Ouvre l'adresse dans Safari.</li><li>Bouton Partager, puis « Sur l'écran d'accueil ».</li></ol>
    <p class="lbl">PC (Chrome ou Edge)</p><ol class="steps-install"><li>Ouvre l'adresse.</li><li>Icône « Installer » à droite de la barre d'adresse.</li></ol>
    <p class="note">Une fois installée et ouverte une fois, l'app fonctionne sans internet. Les mises à jour arrivent à la prochaine ouverture avec du réseau.</p></div>
  <div class="panel"><h3>Mode d'emploi</h3><p>Pas à pas illustré, avec un exemple complet et des tests à cocher. Disponible aussi hors ligne.</p><div class="row"><a class="btn" href="aide/">Ouvrir le mode d'emploi</a></div></div>
  <div class="panel"><h3>À propos</h3><p class="small">Boussole qualité, version ${VERSION}. Les suggestions de cas similaires comparent les mots et les critères de tes analyses enregistrées : ce n'est pas une IA, elles s'améliorent à mesure que ton historique grossit. Pour challenger une analyse (D4, cause racine), passe par Claude.</p></div>`;
  $('r-theme').value=localStorage.getItem('bq-theme')||'';
  $('r-theme').addEventListener('change',e=>{try{localStorage.setItem('bq-theme',e.target.value)}catch(x){}applyTheme()});
  $('r-save').addEventListener('click',()=>{backup();setTimeout(viewReglages,300)});
  $('r-csv').addEventListener('click',exportCSV);
  $('r-file').addEventListener('change',e=>{if(e.target.files[0])restore(e.target.files[0])});
  const w=$('r-wipe');
  w.addEventListener('click',()=>{
    if(w.dataset.armed){cases=[];persist();toast('Toutes les analyses ont été effacées');viewReglages();return}
    w.dataset.armed='1';w.textContent=`Confirmer : effacer ${cases.length} analyse(s)`;setTimeout(()=>{if(w.isConnected){delete w.dataset.armed;w.textContent='Tout effacer'}},5000);
  });
}
function applyTheme(){let t='';try{t=localStorage.getItem('bq-theme')||''}catch(e){}if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme}

/* ---------- Outils ---------- */
let toastT;
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2800)}
function copy(txt){
  const ok=()=>toast('Copié');
  const fb=()=>{const t=document.createElement('textarea');t.value=txt;document.body.appendChild(t);t.select();let r=false;try{r=document.execCommand('copy')}catch(e){}t.remove();toast(r?'Copié':'Copie impossible ici')};
  try{navigator.clipboard.writeText(txt).then(ok,fb)}catch(e){fb()}
}

/* ---------- Navigation ---------- */
function leaveCase(){
  if(cur&&!hasContent(cur)){cases=cases.filter(x=>x.id!==cur.id);persist()}
  else if(cur){clearTimeout(saveT);persist()}
  cur=null;
}
function route(){
  const h=location.hash.slice(1)||'boussole';
  leaveCase();
  const fresh=view.cloneNode(false);view.replaceWith(fresh);view=fresh; // repart d'une vue sans écouteurs
  let tab=h;
  if(h==='nouveau'){const c=blankCase(getBState());cases.push(c);persist();history.replaceState(null,'','#cas-'+c.id);viewCase(c.id,true);tab='analyses'}
  else if(h.startsWith('cas-')){viewCase(h.slice(4));tab='analyses'}
  else if(h==='analyses')viewAnalyses();
  else if(h==='reglages')viewReglages();
  else {viewBoussole();tab='boussole'}
  document.querySelectorAll('[data-tab]').forEach(a=>a.classList.toggle('on',a.dataset.tab===tab||(h==='nouveau'&&a.dataset.tab==='nouveau')));
  window.scrollTo(0,0);
}
addEventListener('hashchange',route);
addEventListener('beforeunload',()=>{if(cur){clearTimeout(saveT);persist()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cur){clearTimeout(saveT);persist()}});

/* Réseau + mise à jour */
const net=()=>{$('net').hidden=navigator.onLine};
addEventListener('online',net);addEventListener('offline',net);net();
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
  navigator.serviceWorker.register('sw.js').then(reg=>{
    const show=()=>{$('update').hidden=false};
    if(reg.waiting&&navigator.serviceWorker.controller)show();
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)show()})});
    $('reload').addEventListener('click',()=>{(reg.waiting||reg.installing)?.postMessage('skip')});
    let done=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!done){done=true;location.reload()}});
  }).catch(()=>{});
}
applyTheme();
route();
}
