# Which measurement closes each bench?

Use the last value in the complete window, including a missing final measurement. An ordered frame ending at the current row can return an intermediate reading. Put the frame end at UNBOUNDED FOLLOWING and sort equal minutes by sample ID.

```sql
SELECT id, LAST_VALUE(reading) OVER (
  PARTITION BY bench ORDER BY minute, id
  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
) AS result
FROM samples ORDER BY id;
```

Every row of bench A gets NULL because its final sample is missing. Both rows of B get 5.
