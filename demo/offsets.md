# Read one observation back

LAG steps back by one ordered sample. Its third parameter supplies a marker for a missing prior row. Choose a marker outside the data domain or return NULL.

```sql
SELECT id, LAG(reading, 1, -1) OVER (
  PARTITION BY bench ORDER BY minute, id
) AS result
FROM samples ORDER BY id;
```

IDs 1 and 6 start a bench and return −1. ID 4 returns 3 despite the three-minute gap. An existing prior row with a NULL reading would return NULL.
