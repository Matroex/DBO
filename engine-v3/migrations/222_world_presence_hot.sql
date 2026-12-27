-- Tabela ma najwyżej jeden wiersz na konto, więc indeks na seen_at nic nie przyspiesza, a przy każdym odświeżeniu wyklucza aktualizację HOT.
DROP INDEX world_presence_seen_idx;
