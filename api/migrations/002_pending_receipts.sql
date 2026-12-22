-- Lot 1, correction 2 : additive et idempotente (DEV/test uniquement, jamais appliquée en production ici).
-- Une recherche est comptée dès sa validation (accusé « en attente »), son résultat réel arrive ensuite
-- avec le même event_id. Seul un booléen est ajouté : aucun terme, aucune IP, aucun identifiant de visiteur.
-- Lignes existantes (clics, recherches déjà complètes) : résolues par défaut.
ALTER TABLE event_receipts ADD COLUMN IF NOT EXISTS resolved boolean NOT NULL DEFAULT true;
