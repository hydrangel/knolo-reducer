# Include one previous batch

Treat every distinct minute with observations as a batch. GROUPS steps over whole batches. For ID 4 it reaches back to both samples in minute 1, despite the gap on the clock.

```sql
SELECT id, SUM(reading) OVER (
  PARTITION BY bench ORDER BY minute
  GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW
) AS result
FROM samples ORDER BY id;
```

ID 4 returns 19. If a batch contains three samples, all three contribute.
