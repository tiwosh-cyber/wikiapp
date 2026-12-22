-- Lot 3 (réserve R-ADM-01) : dénominateur durable de la part « sans résultat » et rattachement au jour de soumission.
-- Additive et idempotente (rejouable sur base neuve ou existante). Aucune statistique historique n'est inventée.

-- Jour UTC de soumission du reçu : le résultat (0, échec, abouti) est ajouté à ce jour, même s'il arrive après minuit.
-- Reçus existants (au plus 1 jour) : jour dérivé de leur réception, qui était déjà le jour de la soumission comptée.
ALTER TABLE event_receipts ADD COLUMN IF NOT EXISTS day date;
UPDATE event_receipts SET day = (received_at AT TIME ZONE 'UTC')::date WHERE day IS NULL;
ALTER TABLE event_receipts ALTER COLUMN day SET DEFAULT (now() AT TIME ZONE 'UTC')::date, ALTER COLUMN day SET NOT NULL;

-- Réponses Wikipédia abouties (0 résultat compris) pour les soumissions du jour.
-- NULL = inconnu : lignes antérieures à cette migration (résultats rattachés au jour de réception, en attente non distinguées).
-- NULL + n reste NULL : un jour mixte reste inconnu. Nouvelles lignes : 0 par défaut.
ALTER TABLE search_daily ADD COLUMN IF NOT EXISTS answered integer CHECK (answered >= 0);
ALTER TABLE search_daily ALTER COLUMN answered SET DEFAULT 0;
