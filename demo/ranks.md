# Number the distinct minutes

A dense rank gives both observations at minute 1 the same label. It leaves no gap before minute 4. Do not put id into the analytic ordering if equal minutes must share a label.

```sql
SELECT id, DENSE_RANK() OVER (
  PARTITION BY bench ORDER BY minute
) AS result
FROM samples ORDER BY id;
```

For bench A the labels are 1, 2, 2, 3, 4. Ordinary RANK would skip 3.
