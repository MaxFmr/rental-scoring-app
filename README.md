# LocaScore — Mise en location & scoring de candidats locataires

Stack complète pour mettre une maison en location, recueillir les dossiers des
candidats via un formulaire, et **classer automatiquement les meilleurs
dossiers** grâce à un moteur de scoring transparent.

Trois usages en un :

1. **Formulaire propriétaire** — publier le bien, fixer le loyer, régler les
   priorités de sélection (pondérations) et les pièces demandées.
2. **Formulaire locataire** — un lien partageable où chaque candidat dépose son
   dossier (revenus, contrat, garant, pièces…).
3. **Tableau de classement** — la liste des candidats triée du meilleur au
   moins bon, avec pour chacun : score global, points clés du dossier, alertes
   (🟢/🟠/🔴) et le détail par critère.

---

## Démarrage rapide

Il faut un Postgres accessible via `DATABASE_URL` (local, Docker, ou une branche
gratuite Neon/Supabase).

```bash
cd rental-scoring-app
npm install
cp .env.example .env            # puis renseignez DATABASE_URL
npm run db:setup                # crée les tables + un jeu de démo (idempotent)
npm run dev
# ouvrir http://localhost:3000
```

`npm run db:setup` insère un jeu de **données de démonstration** (une maison à
Nantes + 3 candidats) pour que le classement ne soit pas vide. Le script est
idempotent (`ON CONFLICT DO NOTHING`) : le relancer ne crée pas de doublons.

### Tester le moteur de scoring (sans rien installer)

Le cœur métier est pur et testé sans dépendance, via le support TypeScript natif
de Node 22+ :

```bash
npm test
# = node --experimental-strip-types --test tests/*.test.ts
```

---

## Le modèle de scoring

Chaque candidat reçoit un **score global sur 100**, moyenne pondérée de cinq
sous-scores (chacun 0–100, avec une explication lisible) :

| Critère | Ce qu’il mesure | Poids par défaut |
|-|-|-|
| **Solvabilité** | ratio revenus / loyer (taux d’effort). Cible ≥ 3× le loyer | 40 % |
| **Stabilité pro** | type de contrat (CDI, CDD, indépendant…) + ancienneté | 20 % |
| **Garanties** | Visale / GLI / caution bancaire / garant physique | 20 % |
| **Dossier** | part des pièces justificatives fournies | 10 % |
| **Durée** | durée d’engagement souhaitée | 10 % |

Le propriétaire ajuste ces poids par bien. Le score se traduit en **tiers** :

- **≥ 80** → Excellent candidat
- **65–79** → Bon candidat
- **50–64** → À étudier
- **< 50** → Risqué

Des **flags** actionnables sont émis, par exemple :

- 🔴 Taux d’effort > 40 %
- 🔴 Revenus sous le seuil exigé **et** aucun garant
- 🟠 Période d’essai en cours · contrat précaire à garantie faible · dossier incomplet
- 🟢 Revenus solides · emploi stable · garantie forte · dossier complet

Le classement départage les ex æquo par la solvabilité, puis par la complétude
du dossier.

> Les seuils sont des repères usuels du marché locatif français, à but
> indicatif — ils ne constituent pas un conseil juridique. La loi encadre les
> pièces exigibles (décret n° 2015-1437) : n’exigez que des documents autorisés.

---

## Stack technique

- **Next.js 14** (App Router) + **React 18** + **TypeScript**
- **Tailwind CSS** pour l’UI
- **Postgres** via `postgres` (postgres.js) — chaque enregistrement est stocké en
  `jsonb`. Compatible Neon / Supabase / Postgres local par un simple
  `DATABASE_URL`, donc **déployable sur Vercel** (le serverless n’a pas de disque
  persistant). Toute la persistance est isolée dans `src/lib/db.ts`.
- Tests via le **runner natif de Node** (`node:test`), sans framework.

---

## Structure

```
rental-scoring-app/
├── src/
│   ├── app/
│   │   ├── page.tsx                       # Tableau de bord des biens
│   │   ├── listings/new/page.tsx          # Formulaire propriétaire
│   │   ├── listings/[id]/page.tsx         # Classement des candidats
│   │   ├── listings/[id]/apply/page.tsx   # Formulaire locataire (lien partageable)
│   │   └── api/…                           # Routes REST (runtime Node.js)
│   ├── components/                         # UI (formulaires, carte candidat, score…)
│   └── lib/
│       ├── types.ts                        # Types du domaine + constantes
│       ├── scoring.ts                      # ⭐ Moteur de scoring (pur, testé)
│       ├── db.ts                           # Store Postgres (jsonb) — 5 fonctions
│       ├── validation.ts                   # Validation aux frontières (API)
│       └── format.ts                       # Formatage € / % / dates (fr-FR)
├── scripts/setup-db.mjs                    # Création des tables + seed (idempotent)
└── tests/scoring.test.ts                   # Tests du moteur
```

---

## API REST

| Méthode | Route | Rôle |
|-|-|-|
| `GET` | `/api/listings` | Liste des biens |
| `POST` | `/api/listings` | Créer un bien |
| `GET` | `/api/listings/:id` | Détail d’un bien |
| `GET` | `/api/listings/:id/applications` | Candidats **classés + scorés** |
| `POST` | `/api/listings/:id/applications` | Déposer un dossier |

---

## Déploiement sur Vercel

1. Poussez ce dépôt sur GitHub.
2. Sur [vercel.com](https://vercel.com) → **New Project** → importez le dépôt
   (Next.js est détecté automatiquement, aucune config de build à écrire).
3. **Storage** → créez une base Postgres (Neon via l’intégration Vercel, ou
   collez l’URL d’un Neon/Supabase existant). Vercel injecte `DATABASE_URL`.
   > Utilisez la **connection string poolée** (host `-pooler`, `sslmode=require`) :
   > elle est compatible avec `prepare: false` (déjà réglé dans `db.ts`).
4. Lancez une fois `npm run db:setup` en local **contre la base de prod** (avec le
   `DATABASE_URL` poolé) pour créer les tables — ou exécutez le SQL équivalent.
5. **Deploy**. Les routes API tournent en `runtime = "nodejs"` (requis par le
   driver Postgres), c’est déjà configuré.

## Pistes d’extension

- Upload effectif des pièces justificatives (S3) plutôt qu’une simple case cochée.
- Authentification propriétaire + espace privé par bien.
- Notifications e-mail à chaque nouveau dossier.
- Export PDF du classement.
- Vérification de revenus (open banking) pour fiabiliser la solvabilité déclarée.
