# DATA — WikiApp

État au lot 1 (22/12/2026). Migrations : [api/migrations/001_init.sql](../api/migrations/001_init.sql) et [002_pending_receipts.sql](../api/migrations/002_pending_receipts.sql) (additive), idempotentes (`IF NOT EXISTS`), schéma `public` uniquement. Le schéma `neon_auth` (géré par Neon) n'est jamais modifié. Les tables d'historique et d'administration (`search_history`, `admin_users`) arriveront au lot 2 dans une migration séparée.

## Tables du lot 1 (compteurs anonymes)

| Table | Clé | Contenu | Donnée personnelle |
|---|---|---|---|
| `search_daily` | `(day, signed_in)` | `searches`, `zero_results`, `failed` | Aucune |
| `term_daily` | `(day, term)` | `count` par terme normalisé | Termes saisis (filtrés, voir ci-dessous) |
| `click_daily` | `(day, title, source)` | `count` ; `source` ∈ `result`, `suggestion`, `on_this_day` | Aucune |
| `event_receipts` | `event_id` (uuid) | `received_at`, `resolved` (résultat reçu ou non) ; purge après 1 jour | Aucune (identifiant aléatoire par événement, aucun terme) |

Aucune IP, aucun identifiant de visiteur, aucun `user_id`, aucune frappe. `day` = date UTC du serveur (`(now() AT TIME ZONE 'UTC')::date`).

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

## Conservation

`event_receipts` : 1 jour. Agrégats : durée non décidée (**Q1**).

## Migrations

Uniquement sur une branche Neon DEV/test, jamais la production :

```powershell
uv run --no-project --python .venv python -m api.migrations.apply --dev-branch
```

(`DATABASE_URL` défini dans la session, jamais affiché ni commité.)
