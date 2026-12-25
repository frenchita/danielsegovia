-- Nota destacada del home. La API deja una sola visible a la vez, pero la columna admite varias.
ALTER TABLE posts ADD COLUMN highlight INTEGER NOT NULL DEFAULT 0 CHECK (highlight IN (0, 1));
