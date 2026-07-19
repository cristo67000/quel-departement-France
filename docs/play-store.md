# Publication sur le Play Store — guide pas à pas

État : PWA prête (v1.1.0). Restent 4 étapes : compte développeur → déploiement HTTPS →
paquet Android (PWABuilder) → fiche Play Console.

## 1. Compte développeur Google Play (à faire par vous)

[play.google.com/console/signup](https://play.google.com/console/signup) — 25 $ US une
seule fois (compte personnel). Vérification d'identité requise (~1–2 jours). Depuis
novembre 2023, un compte personnel doit faire tester l'app par **12 testeurs pendant
14 jours** (test fermé) avant de pouvoir publier en production — prévoir famille/amis.

## 2. Déploiement HTTPS (prérequis TWA)

### Option recommandée : GitHub Pages (gratuit, HTTPS automatique)

1. Créer un dépôt public `france-departements` sur [github.com/new](https://github.com/new)
   (sans README ni .gitignore, le dépôt local existe déjà).
2. Depuis `Desktop/Claude/france-departements` :
   ```powershell
   git remote add origin https://github.com/VOTRE_COMPTE/france-departements.git
   git push -u origin master
   ```
3. Sur GitHub : Settings → Pages → Source « Deploy from a branch » → branche `master`,
   dossier `/ (root)` → Save.
4. L'app sera sur `https://VOTRE_COMPTE.github.io/france-departements/` (2–3 min).
   Le manifest et le service worker utilisent des chemins relatifs : rien à changer.

Alternatives : Netlify ou Cloudflare Pages (glisser-déposer le dossier dans leur
interface web ; compte gratuit requis).

**Mises à jour futures** : un simple `git push` suffit — la TWA affiche toujours le site
en ligne. Repasser par PWABuilder/Play Console uniquement si le manifest, l'icône ou les
permissions changent.

## 3. Paquet Android avec PWABuilder

1. [pwabuilder.com](https://www.pwabuilder.com) → entrer l'URL déployée → *Package for
   stores* → **Android**.
2. Options :
   - **Package ID** : `io.github.votrecompte.departements` (ou domaine inversé si domaine
     personnalisé) — définitif, non modifiable après publication ;
   - **App name** : Départements de France ; **version** : 1.1.0 ;
   - **Signing key** : « Create new » — **conserver précieusement le fichier `.keystore`
     et ses mots de passe** (dans le zip généré) : sans eux, aucune mise à jour du paquet
     ne sera possible ;
   - **All settings → Location delegation : activer** (permission Android native pour la
     géolocalisation).
3. Télécharger le zip : il contient l'`.aab` (à téléverser sur Play Console), le
   `.keystore`, et `assetlinks.json`.

## 4. Digital Asset Links

Copier `assetlinks.json` (du zip PWABuilder) dans le dépôt sous
`.well-known/assetlinks.json`, puis `git push`. Vérifier ensuite que
`https://VOTRE_COMPTE.github.io/france-departements/.well-known/assetlinks.json`
répond. Sans ce fichier, l'app affiche la barre d'adresse Chrome.

## 5. Fiche Play Console — textes prêts à coller

**Titre** (≤ 30 car.) :
> Départements de France

**Description courte** (≤ 80 car.) :
> Carte interactive des 96 départements : régions, chefs-lieux, population.

**Description complète** :
> Explorez les 96 départements de France métropolitaine sur une carte interactive,
> claire et sans publicité.
>
> 🗺️ CARTE COMPLÈTE
> • Limites précises de chaque département (données officielles IGN/Etalab)
> • Couleurs par région, deux fonds de carte au choix (détaillé ou épuré)
> • Fleuves et rivières, massifs montagneux et sommets avec altitude, mers,
>   côtes nommées et îles
>
> 🔍 INFORMATIONS PAR DÉPARTEMENT
> • Nom, numéro, région, chef-lieu
> • Population officielle (INSEE, populations de référence 2023)
> • Recherche instantanée par nom ou numéro
>
> 📍 DANS QUEL DÉPARTEMENT SUIS-JE ?
> Géolocalisation optionnelle et 100 % privée : votre position est traitée
> uniquement sur votre appareil, jamais transmise.
>
> 🔒 RESPECT DE LA VIE PRIVÉE
> Aucune collecte de données, aucun compte, aucune publicité, aucun traceur.
> Fonctionne hors connexion (hors fond de carte).
>
> Idéal pour réviser la géographie, préparer un voyage ou simplement mieux
> connaître la France.

**Éléments graphiques** :
- Icône 512×512 : `icons/icon-512.png`
- Bannière (feature graphic) 1024×500 : `docs/feature-graphic-1024x500.png`
- Captures d'écran (min. 2) : à prendre sur téléphone une fois l'app installée, ou
  via Chrome → DevTools → mode mobile (idéalement 1080×1920 ou plus, portrait) :
  vue France entière, un département sélectionné (panneau ouvert), zoom Bretagne
  (côtes et îles), géolocalisation active.

**Catégorie** : Éducation (ou Voyages et infos locales).
**Tarification** : Gratuit. **Pays** : au minimum France, Belgique, Suisse, Canada.

## 6. Formulaire « Sécurité des données »

- « Votre app collecte-t-elle ou partage-t-elle des types de données utilisateur ? »
  → **Non**.
  Justification (si demandée) : la géolocalisation est traitée éphémèrement sur
  l'appareil, jamais stockée ni transmise — cela ne constitue pas une « collecte »
  au sens de Google Play.
- URL de la politique de confidentialité :
  `https://VOTRE_COMPTE.github.io/france-departements/confidentialite.html`

## 7. Classification du contenu

Questionnaire IARC → catégorie « Référence, actualités ou éducation » → répondre
Non à tout (violence, contenus sexuels, jeux d'argent…) → PEGI 3 / Tous publics.

## 8. Checklist finale avant envoi en validation

- [ ] Compte développeur vérifié
- [ ] PWA en ligne en HTTPS, `confidentialite.html` accessible
- [ ] `.well-known/assetlinks.json` en ligne
- [ ] `.aab` téléversé (test fermé d'abord : 12 testeurs / 14 jours)
- [ ] Fiche remplie (textes ci-dessus), icône + bannière + ≥ 2 captures
- [ ] Sécurité des données : « aucune collecte » + URL confidentialité
- [ ] Classification contenu faite
- [ ] `.keystore` PWABuilder sauvegardé en lieu sûr (2 copies)
