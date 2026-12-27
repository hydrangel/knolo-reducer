# Annotate history with the closing measurement

To put the last value beside every earlier row, extend the window to UNBOUNDED FOLLOWING. For the frame starting at each row, the closing measurement stays the same. Establish a total order by ID within a minute so the final sample is unambiguous even among peers.

```sql
SELECT id, LAST_VALUE(reading) OVER (
  PARTITION BY bench ORDER BY minute, id
  ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING
) AS result
FROM samples ORDER BY id;
```

The output is NULL for bench A and 5 for bench B. An outer filter for one sample belongs in a surrounding SELECT if the calculation must still see later samples.
