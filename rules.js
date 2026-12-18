/* Boussole qualité : règles de choix du cadre et du plan d'action (reprises de la V1). */
const OPTS={
  sit:[["reclamation","Réclamation client"],["interne","Défaut vu en interne"],["derive","Cote qui dérive"],["desaccord","Trieurs pas d'accord"],["chronique","Problème chronique"],["nouveau","Nouveau produit / process"],["zone","Nouvelle zone de tri"],["direction","Présenter à la direction"]],
  grav:[["mineure","Mineure"],["majeure","Majeure"],["critique","Sécurité / réglementaire"]],
  rec:[["premiere","Première fois"],["deja","Déjà vu"],["chronique","Revient sans cesse"]],
  cause:[["evidente","Évidente"],["pistes","Quelques pistes"],["inconnue","Inconnue"]],
  data:[["aucune","Aucune"],["comptage","Comptages de défauts"],["mesures","Mesures (cotes)"]],
  ctrl:[["visuel","Visuel"],["mesure","Instrument de mesure"],["mixte","Les deux"]],
  sect:[["defense","Défense"],["aero","Aéronautique"],["spatial","Spatial"],["ferro","Ferroviaire"],["auto","Automobile"],["autre","Autre"]]
};
const EXAMPLE={sit:"reclamation",grav:"majeure",rec:"deja",cause:"pistes",data:"comptage",ctrl:"visuel",sect:"defense",ctx:""};
const SHOW={ // critères utiles par situation
  reclamation:["grav","rec","cause","data","ctrl","sect"], interne:["grav","rec","cause","data","ctrl","sect"],
  derive:["grav","rec","cause","sect"], desaccord:["grav","sect"], chronique:["grav","cause","data","ctrl","sect"],
  nouveau:["sect","ctrl"], zone:["ctrl","sect"], direction:["data"]
};
const EN9100=["aero","defense","spatial"]; // secteurs couverts par l'EN 9100
const isEN=s=>EN9100.includes(s.sect);
const visRef=s=>["defense","aero"].includes(s.sect)?"ipc610":s.sect==="spatial"?"ecss7061":null; // critère visuel pour cartes électroniques
const REFS={
  iatf1024:{t:"IATF 16949 § 10.2.4 : détrompage (Poka-Yoke), relié à l'AMDEC",ok:true,u:"https://blog.aiag.org/core-tools-and-iatf-169492016-overview",s:["auto"]},
  iatf8511:{t:"IATF 16949 § 8.5.1.1 : plan de surveillance",ok:true,u:"https://blog.aiag.org/core-tools-and-iatf-169492016-overview",s:["auto"]},
  iatf9112:{t:"IATF 16949 § 9.1.1.2 : identification des outils statistiques",ok:true,u:"https://blog.aiag.org/core-tools-and-iatf-169492016-overview",s:["auto"]},
  iatf9223:{t:"IATF 16949 § 9.2.2.3 : audit de processus de fabrication",ok:true,u:"https://blog.aiag.org/core-tools-and-iatf-169492016-overview",s:["auto"]},
  iatf1023:{t:"IATF 16949 § 10.2.3 : résolution de problème",ok:false,s:["auto"]},
  iatfmsa:{t:"IATF 16949 § 7.1.5.1.1 : analyse des systèmes de mesure (MSA)",ok:false,s:["auto"]},
  fmea:{t:"AMDEC AIAG-VDA (2019) : 7 étapes, priorité d'action (AP)",ok:false,s:["auto"]},
  en8513:{t:"EN 9100:2018 § 8.5.1.3 : vérification du processus de production (premier article), à refaire après changement de conception, process ou outillage",ok:true,u:"https://fichespratiques.afnor.org/wp-content/uploads/2021/02/0108_FP-Aero-_01.2021-FR.pdf",s:EN9100},
  en102:{t:"EN 9100:2018 § 10.2 : non-conformité et action corrective",ok:false,s:EN9100},
  en811:{t:"EN 9100:2018 § 8.1.1 : gestion des risques opérationnels",ok:false,s:EN9100},
  en9100:{t:"EN 9100:2018 : exigences qualité pour l'aéronautique, le spatial et la défense (c'est le titre de la norme)",ok:true,u:"https://knowledge.bsigroup.com/products/quality-management-systems-requirements-for-aviation-space-and-defence-organizations",s:EN9100},
  ipc610:{t:"IPC-A-610J (2024) : critères d'acceptabilité des assemblages électroniques ; la classe 3 correspond aux produits « haute performance » (si cartes électroniques)",ok:true,u:"https://blog.ansi.org/ansi/acceptability-electronic-assemblies-ipc-a-610j-2024/",s:["defense","aero"]},
  ecss7061:{t:"ECSS-Q-ST-70-61C (2022) : assemblage haute fiabilité CMS et traversants, critères d'acceptation et de refus (si cartes électroniques)",ok:true,u:"https://ecss.nl/wp-content/uploads/2022/04/ECSS-Q-ST-70-61C%288April2022%29.pdf",s:["spatial"]},
  iso22163:{t:"ISO 22163:2023 (+ amendement 1:2024) : système de management de la qualité ferroviaire, qui définit l'inspection premier article (FAI)",ok:true,u:"https://www.era.europa.eu/era-railway-terminology-collection/firstarticleinspection(fai)/term/international_standard",s:["ferro"]}
};
/* ---------- Règles ---------- */
const S=(tool,what,lv,ref)=>({tool,what,lv,ref});
function cadreOf(s){
  switch(s.sit){
    case 'reclamation': return ["8D","Une réclamation client demande une résolution complète et tracée, de l'endiguement à la clôture. C'est aussi le format que la plupart des clients attendent."];
    case 'interne':
      if(s.grav==='critique') return ["8D","Gravité sécurité ou réglementaire : il faut une analyse complète et une preuve d'efficacité, même si c'est la première fois."];
      if(s.rec!=='premiere') return ["8D","Le défaut est déjà revenu : la première réponse n'a pas traité la cause racine. On passe à une analyse complète."];
      if(s.grav==='majeure'||s.cause==='inconnue') return ["QRQC, puis 8D si besoin","Réaction rapide au poste avec les vraies pièces. Si la cause n'est pas trouvée en quelques jours, on escalade en 8D."];
      return ["QRQC","Première apparition, gravité mineure : une réaction rapide au poste suffit. Escalade en 8D si le défaut revient."];
    case 'derive':
      if(s.grav==='critique'||s.rec==='chronique') return ["8D piloté par la donnée","Dérive grave ou répétée : 8D complet, avec MSA et SPC comme outils de preuve."];
      return ["PDCA piloté par la donnée","On fiabilise d'abord la mesure, puis on suit le process en carte de contrôle pour réagir avant le hors-tolérance."];
    case 'desaccord': return ["Qualification des contrôleurs","Le problème vient du jugement humain : on mesure l'accord entre trieurs (MSA attributs), on clarifie le critère, puis on requalifie."];
    case 'chronique':
      if(s.data==='mesures'&&s.cause==='inconnue') return ["DMAIC (Six Sigma)","Problème chronique, cause inconnue, données de mesure disponibles : une démarche statistique est plus efficace qu'un nouveau 8D."];
      return ["8D, avec analyse Pareto","Problème chronique : on trie d'abord les causes par fréquence, puis on traite la première en 8D complet."];
    case 'nouveau':
      if(s.sect==='auto') return ["APQP / PPAP","Lancement automobile : planifier la qualité et prouver au client que le process est prêt avant la série."];
      if(isEN(s)) return ["Planification qualité + FAI",`Lancement ${({aero:"aéronautique",defense:"défense",spatial:"spatial"})[s.sect]} : analyse de risques, plan de surveillance, puis inspection premier article.`];
      if(s.sect==='ferro') return ["Planification qualité + FAI","Lancement ferroviaire : analyse de risques, plan de surveillance, puis inspection premier article."];
      return ["AMDEC + plan de surveillance","Lancement : identifier les risques avant la série et définir comment on les maîtrise."];
    case 'zone': return ["Démarrage de poste","Une nouvelle zone de tri se construit dans l'ordre : organisation du poste, standard, qualification des trieurs, suivi."];
    case 'direction': return ["A3","Une seule feuille qui raconte le problème, l'analyse et le plan : le format adapté pour une revue de direction."];
  }
}
function delays(s,cadre){
  const fast=cadre.startsWith('QRQC');
  const hot=s.sit==='reclamation'||s.grav==='critique';
  return fast
    ? {sec:"dans l'heure",dec:"dans la journée",mes:"sous 48 h",ana:"sous 48 h",act:"sous 1 semaine",ver:"1 à 2 semaines",per:"à la clôture"}
    : {sec:hot?"sous 24 h":"dans la journée",dec:"J+1 à J+3",mes:"sous 1 semaine",ana:"sous 10 jours",act:"selon l'action, souvent 30 jours",ver:"2 à 6 semaines d'observation",per:"à la clôture"};
}
function problemPlan(s,cadre){
  const d=delays(s,cadre), is8D=cadre.includes('8D'), dmaic=cadre.startsWith('DMAIC');
  const visual=s.ctrl!=='mesure', meas=s.data==='mesures'||s.sit==='derive';
  const P=[];
  const sec=[S("Endiguement","Bloquer les stocks suspects (chez vous, en transit, chez le client) et trier à 100 %. Enregistrer les quantités triées et rejetées.","Tech")];
  if(is8D) sec.unshift(S("Équipe (D1)","Nommer un pilote et réunir les bonnes personnes : production, qualité, méthodes, terrain.","Mgr"));
  if(visual) sec.push(S("Pièce limite / catalogue défauts","Afficher au poste une pièce bonne, une mauvaise et la limite, pour que chaque trieur juge pareil.","Tech",visRef(s)));
  P.push(["Sécuriser le client",d.sec,sec]);

  const dec=[S("QQOQCP","Écrire le problème en faits : quoi, qui, où, quand, comment, combien. Pas de cause à ce stade.","Tech")];
  if(s.rec!=='premiere'||s.cause!=='evidente'||s.sit==='chronique') dec.push(S("Est / N'est pas","Comparer où le défaut apparaît et où il n'apparaît pas (lots, lignes, équipes, dates).","Tech"));
  if(s.data==='aucune') dec.push(S("Feuille de relevé","Lancer dès maintenant un comptage par type de défaut, poste, équipe et heure.","Op"));
  if(s.data!=='aucune'||s.sit==='chronique') dec.push(S("Pareto + stratification","Classer les défauts par fréquence et séparer par origine pour choisir la cible.","Tech"));
  P.push(["Décrire le problème",d.dec,dec]);

  const mes=[];
  if(meas||s.ctrl!=='visuel') mes.push(S("MSA / R&R","Vérifier que l'instrument et les opérateurs mesurent de façon répétable avant de croire les chiffres.","Tech","iatfmsa"));
  if(visual&&(s.sit==='reclamation'||s.rec!=='premiere')) mes.push(S("MSA attributs","Faire juger un lot de pièces connues (bonnes, mauvaises, limites) par chaque trieur et mesurer l'accord.","Tech","iatfmsa"));
  if(mes.length) P.push(["Fiabiliser la mesure",d.mes,mes]);

  const ana=[];
  if(s.cause!=='evidente') ana.push(S("Brainstorming + Ishikawa","Lister les causes possibles par famille 6M : main-d'œuvre, matière, méthode, machine, milieu, mesure.","Tech"));
  ana.push(S("5 Pourquoi, deux chaînes","Pourquoi le défaut est apparu, et pourquoi il n'a pas été détecté. S'arrêter sur une cause sur laquelle on peut agir.","Tech"));
  if(meas) ana.push(S("Histogramme + diagramme de dispersion","Montrer avec les données que la cause retenue fait bien varier le défaut.","Tech","iatf9112"));
  if(dmaic) ana.push(S("Tests statistiques / plan d'expériences","Phase Analyse du DMAIC : isoler les facteurs qui pèsent vraiment sur la variabilité.","Tech"));
  ana.push(S("Preuve de la cause racine","Reproduire le défaut en activant la cause, ou le faire disparaître en la supprimant. Démontrer plutôt que supposer.","Tech",is8D?"iatf1023":null));
  P.push([dmaic?"Mesurer et analyser (DMAIC)":"Analyser les causes",d.ana,ana]);

  const act=[];
  if(s.cause!=='evidente') act.push(S("Matrice de décision","Comparer les actions possibles sur l'efficacité, le coût et le délai, puis choisir.","Tech"));
  act.push(S("Poka-Yoke",s.grav==='mineure'?"Rendre l'erreur impossible si c'est réalisable à coût raisonnable ; sinon, un standard clair.":"Action prioritaire : rendre l'erreur impossible ou immédiatement visible, à la cause et à la détection.","Tech","iatf1024"));
  act.push(S("Standard de travail / OPL","Mettre à jour l'instruction de poste et former les opérateurs concernés. Tracer dans la matrice de compétences.","Tech"));
  P.push(["Agir sur la cause racine",d.act,act]);

  const ver=[];
  if(meas) ver.push(S("Carte SPC + capabilité","Suivre la caractéristique en carte de contrôle et recalculer le Cpk après l'action.","Op","iatf9112"));
  else ver.push(S("Relevé + Pareto avant / après","Comparer le taux de défaut sur la même durée avant et après l'action.","Op"));
  ver.push(S("Critère de clôture fixé à l'avance","Exemple : zéro défaut sur 3 lots ou 4 semaines. On lève le tri renforcé seulement après cette preuve.","Mgr"));
  P.push(["Vérifier l'efficacité",d.ver,ver]);

  const per=[S("AMDEC + plan de surveillance","Ajouter le mode de défaillance et revoir les notes. Mettre à jour les contrôles et fréquences.","Tech","iatf8511"),
    S("Audit de poste (LPA)","Vérifier régulièrement sur le terrain que le nouveau standard est appliqué.","Mgr","iatf9223"),
    S("Leçons apprises","Déployer la solution sur les produits, lignes ou sites similaires.","Mgr")];
  if(isEN(s)) per.push(S("Premier article (FAI)","Si l'action change le process ou l'outillage, refaire la vérification premier article.","Tech","en8513"));
  else if(s.sect==='ferro') per.push(S("Premier article (FAI)","Si l'action change le process ou l'outillage, refaire l'inspection premier article.","Tech","iso22163"));
  if(is8D) per.push(S("Clôture (D8)","Valider la clôture avec le client et reconnaître le travail de l'équipe.","Mgr"));
  if(!is8D&&!dmaic) per.push(S("Règle d'escalade","Si le défaut revient, ouvrir un 8D complet.","Tech"));
  P.push(["Pérenniser",d.per,per]);
  return P;
}
function desaccordPlan(s){
  return [
    ["Sécuriser le client","sous 24 h",[S("Recontrôle des lots","Recontrôler les lots triés par les trieurs en écart, ou les faire trier par un trieur de référence.","Tech")]],
    ["Décrire le problème","J+1 à J+3",[S("QQOQCP","Quels défauts sont jugés différemment, par qui, sur quel poste, à quel moment.","Tech")]],
    ["Fiabiliser la mesure","sous 1 semaine",[S("MSA attributs","Préparer un lot de pièces connues (bonnes, mauvaises, limites), faire juger chaque trieur plusieurs fois à l'aveugle, mesurer l'accord entre eux et avec la référence.","Tech","iatfmsa")]],
    ["Analyser les causes","sous 10 jours",[S("Ishikawa","Critère flou, éclairage, fatigue, cadence, formation, pièce limite absente.","Tech"),S("5 Pourquoi","Sur chaque écart de jugement retenu.","Tech")]],
    ["Agir sur la cause racine","sous 30 jours",[S("Catalogue défauts + pièces limites","Définir le critère avec des photos et des pièces réelles, validé par le client.","Tech",visRef(s)),S("Poste de contrôle","Corriger l'éclairage, la position, la cadence.","Tech"),S("Formation + habilitation","Former, puis habiliter chaque trieur sur la base du test. Mettre à jour la matrice de compétences.","Mgr")]],
    ["Vérifier l'efficacité","2 à 4 semaines",[S("Refaire la MSA attributs","Même lot, mêmes trieurs : l'accord doit progresser.","Tech")]],
    ["Pérenniser","à la clôture",[S("Requalification périodique","Retester les trieurs à fréquence fixe et à chaque nouvel arrivant.","Mgr"),S("Audit de poste","Vérifier que le catalogue est présent et utilisé.","Mgr","iatf9223")]]
  ];
}
function nouveauPlan(s){
  const P=[
    ["Analyser les risques","avant la série",[S("AMDEC process","Lister les modes de défaillance de chaque étape, leurs effets et causes, et prioriser les actions.","Tech","fmea")]],
    ["Définir la maîtrise","avant la série",[S("Plan de surveillance","Pour chaque caractéristique : quoi contrôler, comment, à quelle fréquence, réaction si dérive.","Tech","iatf8511"),S("Poka-Yoke","Prévoir les détrompeurs sur les risques les plus élevés de l'AMDEC.","Tech","iatf1024")]],
    ["Valider","pré-série",[S("MSA","Valider les moyens de mesure et de contrôle, y compris visuels.","Tech","iatfmsa")]]
  ];
  if(s.sect==='auto'){P[2][2].push(S("Capabilité préliminaire","Mesurer Ppk sur la pré-série pour les caractéristiques spéciales.","Tech","iatf9112"));P[2][2].push(S("Dossier PPAP","Rassembler les preuves et les soumettre au client.","Mgr"));}
  else if(isEN(s)) P[2][2].push(S("Inspection premier article (FAI)","Vérifier une première pièce contre toute la définition et conserver le dossier.","Tech","en8513"));
  else if(s.sect==='ferro') P[2][2].push(S("Inspection premier article (FAI)","Vérifier une première pièce contre toute la définition et conserver le dossier.","Tech","iso22163"));
  else P[2][2].push(S("Capabilité préliminaire","Vérifier que le process tient la tolérance avec une marge.","Tech"));
  P.push(["Démarrer","semaine 1",[S("Standard de travail","Instructions de poste et formation des opérateurs.","Tech"),S("Feuille de relevé","Compter les défauts dès les premières pièces.","Op")]]);
  P.push(["Pérenniser","après 1 à 3 mois",[S("Revue AMDEC","Mettre à jour avec les défauts réellement rencontrés.","Tech","fmea"),S("Audit de processus","Vérifier l'application des standards et du plan de surveillance.","Mgr","iatf9223")]]);
  return P;
}
function zonePlan(s){
  const visual=s.ctrl!=='mesure';
  return [
    ["Organiser le poste","avant démarrage",[S("5S","Trier, ranger, nettoyer, puis fixer l'emplacement de chaque chose.","Op"),S("Management visuel","Zones bon / mauvais / à trier / en attente, identifiées au sol et par étiquettes.","Tech")]],
    ["Définir le standard","avant démarrage",[S("Instruction de tri","Critère, méthode, cadence, enregistrement, réaction en cas de défaut.","Tech"),visual?S("Catalogue défauts + pièces limites","Validés avec le client avant de commencer.","Tech",visRef(s)):S("Moyen de mesure","Choisir l'instrument et la méthode de mesure.","Tech")]],
    ["Qualifier les trieurs","J0",[S(visual?"MSA attributs":"MSA / R&R",visual?"Tester chaque trieur sur des pièces connues avant de l'habiliter.":"Valider l'instrument et les opérateurs.","Tech","iatfmsa"),S("Matrice de compétences","Tracer qui est habilité sur quel tri.","Mgr")]],
    ["Suivre","dès J1",[S("Feuille de relevé","Compter par type de défaut, lot et équipe.","Op"),S("Pareto hebdomadaire","Remonter au client les défauts principaux.","Tech")]],
    ["Pérenniser","chaque semaine",[S("Audit de poste","Vérifier 5S, standard et enregistrements.","Mgr","iatf9223")]]
  ];
}
function directionPlan(s){
  const data=s.data==='aucune'?S("Données à collecter","Sans chiffres, l'A3 ne convaincra pas : lancer un relevé avant la revue.","Op"):S("Pareto / tendance","Montrer l'état actuel avec un graphique simple.","Tech");
  return [
    ["Poser le problème","J0",[S("Contexte + QQOQCP","Pourquoi le sujet compte (coût, client, sécurité) et faits clés.","Tech"),data]],
    ["Fixer la cible","J0",[S("Objectif chiffré","Exemple : PPM divisé par deux d'ici fin du trimestre.","Mgr")]],
    ["Analyser","sous 1 semaine",[S("Ishikawa + 5 Pourquoi","La cause racine en quelques lignes, avec la preuve.","Tech")]],
    ["Proposer","sous 1 semaine",[S("Contre-mesures + plan","Qui fait quoi, pour quand. Une matrice de décision si plusieurs options.","Tech")]],
    ["Suivre","chaque revue",[S("Indicateur de suivi","Le même graphique, mis à jour, pour montrer l'effet.","Mgr")]]
  ];
}
function traps(s,cadre){
  const t=[];
  if(['reclamation','interne','chronique','derive'].includes(s.sit)){
    t.push("Ne pas écrire « erreur opérateur » comme cause racine : demander pourquoi l'erreur a été possible et pourquoi elle n'a pas été détectée.");
    if(s.grav!=='mineure') t.push("Une formation seule n'est pas une action corrective durable : chercher d'abord un détrompeur ou un changement de méthode.");
  }
  if(s.data==='aucune'&&!['nouveau','zone'].includes(s.sit)) t.push("Sans données, l'analyse repose sur des suppositions : lancer le relevé dès le premier jour.");
  if(s.ctrl!=='mesure'&&['reclamation','interne','chronique','zone','desaccord'].includes(s.sit)) t.push("Un tri visuel à 100 % ne détecte pas 100 % des défauts : c'est un endiguement, pas une solution.");
  if(s.sit==='derive') t.push("Ne pas régler la machine à chaque point mesuré : réagir seulement aux signaux de la carte de contrôle.");
  if(s.sit==='chronique') t.push("Si plusieurs 8D ont déjà échoué, changer de méthode plutôt que refaire le même 8D.");
  if(s.sit==='nouveau') t.push("Une AMDEC remplie après le lancement, juste pour le dossier, ne sert à rien : elle doit orienter les choix avant la série.");
  if(s.sit==='direction') t.push("Un A3 ne se remplit pas seul au bureau : il se construit avec le terrain.");
  if(cadre.includes('8D')) t.push("Un bon 8D n'est pas le plus rapide : le D4 doit démontrer la cause, le D6 prouver qu'elle ne revient pas.");
  return t.slice(0,4);
}
function computePlan(s){
  s=Object.assign({},EXAMPLE,s);
  const show=SHOW[s.sit]||[];
  const [cadre,why]=cadreOf(s);
  const plan=s.sit==='desaccord'?desaccordPlan(s):s.sit==='nouveau'?nouveauPlan(s):s.sit==='zone'?zonePlan(s):s.sit==='direction'?directionPlan(s):problemPlan(s,cadre);
  const tr=traps(s,cadre);
  const keys=[...new Set(plan.flatMap(p=>p[2].map(st=>st.ref)).filter(Boolean))].filter(k=>REFS[k].s.includes(s.sect)||(!show.includes('sect')&&REFS[k].s.includes('auto')));
  if(s.sit!=='direction'&&isEN(s)) keys.push('en9100','en102');
  if(s.sit==='nouveau'&&isEN(s)) keys.push('en811');
  return {s,show,cadre,why,plan,traps:tr,refs:keys.map(k=>REFS[k])};
}
function optLabel(k,v){return (OPTS[k].find(o=>o[0]===v)||[,''])[1]}
