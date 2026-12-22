# DATA — WikiApp

État au lot 2 en cours (22/12/2026, rebasé sur le lot 1 accepté `9095c23`). Migrations idempotentes (`IF NOT EXISTS`), schéma `public` uniquement : [001_init.sql](../api/migrations/001_init.sql) et [002_pending_receipts.sql](../api/migrations/002_pending_receipts.sql) (lot 1), [003_accounts.sql](../api/migrations/003_accounts.sql) (lot 2, jamais appliquée ; ex-`002_accounts.sql` renumérotée). Le schéma `neon_auth` (géré par Neon) n'est jamais modifié.

## Tables du lot 1 (compteurs anonymes)

| Table | Clé | Contenu | Donnée personnelle |
|---|---|---|---|
| `search_daily` | `(day, signed_in)` | `searches`, `zero_results`, `failed` | Aucune |
| `term_daily` | `(day, term)` | `count` par terme normalisé | Termes saisis (filtrés, voir ci-dessous) |
| `click_daily` | `(day, title, source)` | `count` ; `source` ∈ `result`, `suggestion`, `on_this_day` | Aucune |
| `event_receipts` | `event_id` (uuid) | `received_at`, `resolved` (résultat reçu ou non) ; purge après 1 jour | Aucune (identifiant aléatoire par événement, aucun terme) |

Aucune IP, aucun identifiant de visiteur, aucun `user_id` dans les agrégats, aucune frappe (lot 2 : `user_id` temporaire dans le reçu d'un envoi connecté seulement, voir plus bas). `day` = date UTC du serveur (`(now() AT TIME ZONE 'UTC')::date`).

## Règles d'écriture

- **Recherche soumise** (`POST /api/searches`) : +1 `searches` (`signed_in = false` au lot 1). `results = 0` → +1 `zero_results`. `results = null` (échec Wikipédia) → +1 `failed`.
  - Hypothèse DEV **Q6** : une recherche en échec compte comme recherche ; la part « sans résultat » se calculera sur `searches - failed`.
  - Hypothèse DEV **Q3** : « Réessayer » n'envoie rien.
  - R-STAT-01 : chaque soumission envoie exactement un événement, avec son vrai résultat, même si une soumission plus récente ou « Effacer » a annulé son affichage (annulation ≠ échec : `results` vaut le nombre réel, `null` seulement si Wikipédia échoue). Correction du NO GO Codex du 22/12/2026.
  - R-STAT-01, fermeture d'onglet (NO GO Codex n° 2) : deux envois par soumission, même `event_id`. `results = "pending"` dès la validation → +1 `searches` et terme, reçu `resolved = false`. Résultat réel ensuite → seulement `zero_results` / `failed`, reçu `resolved = true`. Si « pending » est perdu, le résultat compte l'ensemble ; ordre indifférent, retransmissions et concurrence sans doublon (verrou `ON CONFLICT`). Une soumission jamais résolue (onglet fermé avant Wikipédia) reste dans `searches`, ni 0 résultat ni échec. Si le réseau est totalement coupé à la validation, rien n'est compté (pas de file hors ligne au lot 1).
  - Hypothèse DEV **Q8** : règles « proposées » du cadrage appliquées telles quelles (comptage à la validation, clics séparés par source, suggestion ≠ recherche).
- **Terme** : normalisé (NFKC, minuscules `casefold`, espaces réduits) puis +1 dans `term_daily` s'il est éligible. Hypothèse DEV en attente de **Q2** : un terme contenant `@` ou au moins 9 chiffres (e-mail, téléphone, carte) n'est pas conservé, mais reste compté dans `search_daily`. Seuil de rareté : appliqué à la lecture (lot 3), pas au stockage.
- **Clic** (`POST /api/clicks`) : +1 `click_daily` ; jamais de ligne dans `search_daily`.
- **Idempotence** : chaque événement porte un `event_id` aléatoire. L'insertion dans `event_receipts` et les agrégats sont dans la même transaction ; une retransmission du même `event_id` ne modifie rien (pour une recherche : la recherche compte une fois, son résultat une fois).
- Requêtes SQL paramétrées uniquement.

## Tables du lot 2 (migration [003_accounts.sql](../api/migrations/003_accounts.sql), non appliquée)

| Table | Clé | Contenu | Donnée personnelle |
|---|---|---|---|
| `search_history` | `id` (bigserial), index `(user_id, created_at desc)` | `user_id` (`sub` du JWT vérifié), `query` (1 à 300 caractères, espaces de bord retirés), `created_at` | Oui : recherches d'un utilisateur connecté, visibles de lui seul |
| `admin_users` | `user_id` | `created_at` ; inséré manuellement en SQL par Dot, jamais par l'API | Identifiant de compte |

- **Recherche soumise connectée** : avec un jeton valide, +1 `search_daily` (`signed_in = true`) et une ligne `search_history`, dans la même transaction que la première phase reçue (« pending » ou résultat), sous le même `event_id` (une retransmission n'ajoute rien). Le résultat met ensuite à jour `zero_results` / `failed` de la ligne `signed_in = true` ; jamais reçu → résultat inconnu. Jeton invalide sur l'une ou l'autre phase → 401, aucune écriture. Les agrégats restent sans `user_id`.
- **Propriétaire du reçu** : `event_receipts.user_id` (ajouté par 003) = `sub` vérifié pour un envoi connecté, `NULL` pour un envoi anonyme (aucun identifiant de visiteur), purgé avec le reçu après 1 jour. La résolution n'a lieu que si le propriétaire est identique (`IS NOT DISTINCT FROM`) : un autre compte, ou un mélange compte/anonyme, est ignoré (204, rien d'écrit). Le frontend envoie les deux phases avec le jeton obtenu à la soumission, donc une déconnexion entre les deux ne mélange rien ; connecté sans jeton utilisable, il n'envoie rien (jamais de repli anonyme).
- **Lecture** : 50 dernières entrées du demandeur (hypothèse Q7). **Suppression** : `WHERE id = … AND user_id = …` ; une entrée d'un autre compte renvoie 404.
- **Rôle** : `isAdmin` = présence dans `admin_users` ; jamais lu du jeton, du corps ni d'un en-tête.

## Conservation

`event_receipts` : 1 jour. Agrégats et historique : durée non décidée (**Q1**) ; l'utilisateur peut effacer son historique. Suppression de compte : **Q5**.

## Migrations

Uniquement sur une branche Neon DEV/test, jamais la production :

```powershell
uv run --no-project --python .venv python -m api.migrations.apply --dev-branch
```

(`DATABASE_URL` défini dans la session, jamais affiché ni commité.)
