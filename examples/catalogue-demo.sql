CREATE TABLE books (
  sku TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  published INTEGER NOT NULL,
  editorial_note TEXT NOT NULL
);
INSERT INTO books VALUES
  ('book-7', 'World Atlas', 1, 'Second printing'),
  ('book-8', 'Atlas of Tomorrow', 0, 'Unreleased draft');

CREATE VIEW hardwire_catalogue AS
SELECT json_object('id', sku, 'name', title) AS record_json
FROM books
WHERE published = 1;
