# A bench with two clocks

Two samples can share a minute. The permanent sample ID breaks a tie when order within a minute matters. The second bench has its own sequence. Reading 5 exists, but its measurement is unknown.

```sql
CREATE TABLE samples(
  id INTEGER PRIMARY KEY,
  bench TEXT NOT NULL,
  minute INTEGER NOT NULL,
  reading INTEGER
);
INSERT INTO samples VALUES
  (1, 'A', 0, 4),
  (2, 'A', 1, 7),
  (3, 'A', 1, 3),
  (4, 'A', 4, 9),
  (5, 'A', 5, NULL),
  (6, 'B', 1, 6),
  (7, 'B', 2, 5);
```

Every recipe uses these seven rows. Read the second output column in ID order. Reset the database before repeating the setup.
