-- Lot 1 : compteurs anonymes. Idempotent (rejouable sur base neuve ou existante).
-- Schéma applicatif public uniquement ; le schéma neon_auth n'est jamais modifié.
-- Aucune IP, aucun identifiant de visiteur ni user_id dans ces tables.

-- Accusés de réception des événements (dédoublonnage des retransmissions).
-- event_id est aléatoire et généré par événement ; conservation courte (purge à 1 jour par l'API).
CREATE TABLE IF NOT EXISTS event_receipts (
  event_id uuid PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS event_receipts_received_at ON event_receipts (received_at);

CREATE TABLE IF NOT EXISTS search_daily (
  day date NOT NULL,
  signed_in boolean NOT NULL,
  searches integer NOT NULL DEFAULT 0 CHECK (searches >= 0),
  zero_results integer NOT NULL DEFAULT 0 CHECK (zero_results >= 0),
  failed integer NOT NULL DEFAULT 0 CHECK (failed >= 0),
  PRIMARY KEY (day, signed_in)
);

CREATE TABLE IF NOT EXISTS term_daily (
  day date NOT NULL,
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 300),
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (day, term)
);

CREATE TABLE IF NOT EXISTS click_daily (
  day date NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  source text NOT NULL CHECK (source IN ('result', 'suggestion', 'on_this_day')),
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (day, title, source)
);
