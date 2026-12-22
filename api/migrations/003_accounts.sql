-- Lot 2 : historique personnel et rôle administrateur. Idempotent (rejouable sur base neuve ou existante).
-- user_id = `sub` du JWT Neon Auth vérifié côté serveur. Le schéma neon_auth n'est jamais modifié.

CREATE TABLE IF NOT EXISTS search_history (
  id bigserial PRIMARY KEY,
  user_id text NOT NULL CHECK (char_length(user_id) BETWEEN 1 AND 255),
  query text NOT NULL CHECK (char_length(query) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS search_history_user_created ON search_history (user_id, created_at DESC);

-- Rôle administrateur : inséré manuellement en SQL par Dot sur la branche voulue, jamais par l'API.
CREATE TABLE IF NOT EXISTS admin_users (
  user_id text PRIMARY KEY CHECK (char_length(user_id) BETWEEN 1 AND 255),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Propriétaire d'un reçu en attente : seul le même compte (ou l'anonyme pour un reçu anonyme) peut le résoudre.
-- NULL pour un envoi anonyme : aucun identifiant de visiteur. Purgé avec le reçu après 1 jour.
ALTER TABLE event_receipts ADD COLUMN IF NOT EXISTS user_id text CHECK (char_length(user_id) BETWEEN 1 AND 255);
