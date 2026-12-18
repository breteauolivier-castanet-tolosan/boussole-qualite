# Boussole qualité – application hors ligne

## Ce que fait l'app
- Boussole : choisit le cadre (8D, QRQC, DMAIC, A3…) et le plan d'action selon la situation.
- Analyses : fiche D1 à D8 (QQOQCP, Est/N'est pas, Ishikawa 6M, 5 Pourquoi sur 2 chaînes, cause racine + preuve, actions, efficacité, clôture).
- Historique, recherche, statistiques (familles Ishikawa les plus citées, mots-clés récurrents, actions en retard).
- Cas similaires : compare les mots et les critères avec tes analyses passées (pas d'IA).
- Export : PDF (impression), texte, Excel (CSV), sauvegarde/restauration (fichier JSON).
- Fonctionne sans internet une fois installée. Les données restent sur l'appareil.

## Mettre l'app en ligne (une seule fois)
Une app installable doit être servie en HTTPS. Le plus simple, gratuit :
1. GitHub Pages : créer un dépôt, y déposer tout le contenu de ce dossier, puis Settings > Pages > Deploy from branch (main, /root). Adresse obtenue : https://<ton-compte>.github.io/<depot>/
2. Ou Netlify Drop (app.netlify.com/drop) : glisser le dossier dans la page, avec un compte gratuit pour garder le site.

## Installer
- Android (Chrome) : ouvrir l'adresse, menu ⋮ > « Installer l'application ».
- iPhone (Safari) : ouvrir l'adresse, Partager > « Sur l'écran d'accueil ».
- PC (Chrome ou Edge) : ouvrir l'adresse, icône « Installer » dans la barre d'adresse.
Ouvrir l'app une fois avec internet : ensuite elle marche hors ligne.

## Passer les données du téléphone au PC
Réglages > Sauvegarder (fichier) sur l'un, puis Réglages > Restaurer sur l'autre. Les fusions gardent la version la plus récente de chaque analyse.

## Mettre à jour l'app
Remplacer les fichiers sur l'hébergement et changer CACHE dans sw.js (ex. bq-v1.0.1). Les appareils affichent « Nouvelle version disponible ».
