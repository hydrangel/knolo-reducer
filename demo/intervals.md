# Sum across the preceding minute

Use RANGE on a single numeric clock when elapsed time matters. At minute 4, the interval starts at minute 3. The older measurements at minute 1 fall outside it.

```sql
SELECT id, SUM(reading) OVER (
  PARTITION BY bench ORDER BY minute
  RANGE BETWEEN 1 PRECEDING AND CURRENT ROW
) AS result
FROM samples ORDER BY id;
```

Rows 2 and 3 each return 14. Row 4 returns 9. This recipe counts minutes, even when the device sent no samples in an interval.
