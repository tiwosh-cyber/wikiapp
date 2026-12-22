# DATA — WikiApp

État au lot 3 en cours (22/12/2026, base provisoire lot 2 `1ebaef7`) ; migration 004 ajoutée (voir « Lot 3 »). Migrations idempotentes (`IF NOT EXISTS`), schéma `public` uniquement : [001_init.sql](../api/migrations/001_init.sql) et [002_pending_receipts.sql](../api/migrations/002_pending_receipts.sql) (lot 1), [003_accounts.sql](../api/migrations/003_accounts.sql) (lot 2, jamais appliquée ; ex-`002_accounts.sql` renumérotée). Le schéma `neon_auth` (géré par Neon) n'est jamais modifié.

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
  - Hypothèse DEV **Q6** : une recherche en échec compte comme recherche ; elle est exclue de la part « sans résultat » (lot 3 : `zero_results / answered`, voir plus bas).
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

## Lot 3 : dénominateur et jour de soumission (migration [004_answered_by_submission_day.sql](../api/migrations/004_answered_by_submission_day.sql), non appliquée)

Résout la réserve R-ADM-01 du lot 1. Additive et idempotente ; aucune statistique historique n'est inventée ni recalculée.

| Colonne | Contenu |
|---|---|
| `event_receipts.day` | Jour UTC de soumission (défaut : jour d'insertion du reçu ; reçus existants : jour de `received_at`). Purgé avec le reçu. |
| `search_daily.answered` | Réponses Wikipédia abouties (0 résultat compris) des soumissions du jour. `NULL` = inconnu (lignes antérieures à 004) ; `NULL + n` reste `NULL`, un jour mixte reste donc inconnu. |

- **Rattachement** : le résultat (abouti, 0 ou échec) s'ajoute à la ligne `(event_receipts.day, signed_in)` du reçu, même s'il arrive après minuit UTC. Comptage, idempotence et propriétaire du reçu (lots 1 et 2) inchangés : même transaction, même verrou `ON CONFLICT`.
- **Part « sans résultat »** (remplace l'hypothèse `searches - failed`) : `zero_results / answered`, sur les seuls jours où `answered` est connu. **En attente** = `searches - answered - failed` : soumissions sans résultat connu (onglet fermé avant la réponse), ni 0 ni échec. Les échecs (Q6) restent des recherches mais sortent du calcul.
- **Jours antérieurs à 004** : volumes affichés ; part sans résultat et « en attente » inconnues (`null`, comptées dans `unknownDays`). Leurs anciens résultats étaient rattachés au jour de réception : non corrigeable, donc non utilisé.
- **Classements** (`GET /api/admin/stats`) : seuil de rareté appliqué à la lecture (`STATS_MIN_COUNT`, défaut 5 occurrences sur la période, proposition Q2 non validée) ; exclusion des termes ou titres contenant un mot de la liste `SENSITIVE` d'`api/index.py` (proposition DEV à relire par Pierre) ou de `STATS_SENSITIVE_TERMS`, et du filtre e-mail/chiffres. Exclus des Top 10, toujours comptés dans les volumes.
- **Ordre de déploiement** : appliquer 004 avant le code du lot 3 (le code écrit `answered` et lit `event_receipts.day`).

## Conservation

`event_receipts` : 1 jour. Agrégats et historique : durée non décidée (**Q1**) ; l'utilisateur peut effacer son historique. Suppression de compte : **Q5**.

## Migrations

Uniquement sur une branche Neon DEV/test, jamais la production :

```powershell
uv run --no-project --python .venv python -m api.migrations.apply --dev-branch
```

(`DATABASE_URL` défini dans la session, jamais affiché ni commité.)
