# Compare the two ends of an expanding sample

Subtract the first measurement from the last value observed so far. The window grows by one row at a time, even for peers with the same minute. This gives a change from the starting point. A cumulative total would answer a different question.

```sql
SELECT id, LAST_VALUE(reading) OVER w - FIRST_VALUE(reading) OVER w AS result
FROM samples
WINDOW w AS (
  PARTITION BY bench ORDER BY minute, id
  ROWS UNBOUNDED PRECEDING
)
ORDER BY id;
```

ID 3 returns −1 because its reading is 3 and the initial reading was 4. ID 5 returns NULL.
