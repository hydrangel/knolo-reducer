# Advance the sum one sample at a time

The total should move from 4 to 11 to 14, even though IDs 2 and 3 are peers under a minute-only sort. Give the window a unique order and count individual rows. SUM ignores the missing measurement.

```sql
SELECT id, SUM(reading) OVER (
  PARTITION BY bench ORDER BY minute, id
  ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS result
FROM samples ORDER BY id;
```

Sorting only by minute with the default frame would give 14 for both samples in minute 1.
