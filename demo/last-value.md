# Which input was the last one recorded successfully?

To carry the most recent nonempty value through a missing measurement, keep a running count of populated samples. Use each count as a bucket. The second window sees at most one populated reading in each bucket.

```sql
WITH runs AS (
  SELECT *, COUNT(reading) OVER (
    PARTITION BY bench ORDER BY minute, id ROWS UNBOUNDED PRECEDING
  ) AS bucket
  FROM samples
)
SELECT id, MAX(reading) OVER (PARTITION BY bench, bucket) AS result
FROM runs ORDER BY id;
```

ID 5 carries 9. A missing prefix would stay NULL. Sorting by reading would lose the order of observations.
