# Knolo Reducer

**Every edit passes by itself. Which combination buried the answer?**

Four new SQLite lessons enter a small reference pack. A search for `window total peers` used to show the row-by-row sum. Now the first two slots go to articles on other topics. Both results have valid receipts. Undoing the most recent relevant lesson brings the sum back and hides the answer to a different query.

[Open the offline replay](replay.html) locally. Try **Release**, turn off **C**, then choose **Undo B**. Select any filename to read the actual excerpt. The viewer is self-contained and makes no requests.

[![SQLite window recipes with two of three checks passing in the full release](preview.png)](replay.html)

## Reproduce

Use Node 22.14 or newer. The first command fetches locked packages. Everything else runs offline. No account, model, hosted index or API key is needed.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
npm test
npm run check
npm run ask -- "minutes range"
```

The demo runs 48 searches across 16 fresh builds. The tests include every possible pass/fail table for four edits. The check rebuilds five V5 images byte for byte, mounts their exported copies with the published MCP server, replays 15 portable receipts, checks their citations and compares the saved HTML with fresh results. It also runs nine SQL recipes in memory. Node 22 may print an experimental SQLite warning.

## The two interacting failures

| Selected edits | Last value | Running total | Dense rank |
| --- | --- | --- | --- |
| Base or any one edit | Pass | Pass | Pass |
| A and B | Miss | Pass | Pass |
| B and C | Pass | Miss | Pass |
| Full release | Pass | Miss | Pass |
| Undo C | Miss | Pass | Pass |
| Undo B | Pass | Pass | Pass |
| Undo A and C | Pass | Pass | Pass |

A and B displace the original closing recipe. C supplies a second correct closing recipe. B and C together displace the running total. D is independent. **Undo B** preserves the most new material. Undoing A and C also works, and neither edit alone is enough. These are suggestions for editorial review. No files are rolled back.

A check requires the exact, case-sensitive text in the body of an excerpt from an allowed source within the requested hit limit. A file label in the Box header does not qualify. This measures what reached the agent. A verified receipt establishes integrity and replay. The separate [SQLite checks](bin/examples.mjs) compare 63 values against expected rows on a synthetic dataset with tied minutes, missing observations and two partitions. See the [SQLite window function reference](https://www.sqlite.org/windowfunctions.html) for frame semantics.

## Reuse the reducer

Start with [demo/case.json](demo/case.json) and the [input guide](CASES.md). Supply your own Markdown or text documents and expected excerpts. The reducer keeps every combination, including ones where a larger edit fixes a smaller failure. A set is *inclusion-minimal* when no proper subset has the same effect. A simple check of one-edit removals can miss this distinction.

```sh
node bin/reduce.mjs demo/case.json --html local-replay.html --json local-report.json --excerpts
node bin/reduce.mjs demo/case.json --gate
```

Choose new output names. The second command deliberately exits **2** for this release. Ordinary analysis exits **0** after a complete measurement. Invalid inputs and execution errors exit **1**. A report contains queries, expected snippets, article filenames and pins. `--excerpts` additionally includes retrieved passages. Review local reports before sharing.

## Inspect the portable evidence

The [release pack](proof/15/files.v5) contains the [seven sample rows](demo/readings.md) and all nine recipes. Each recorded directory has a V5 image, three redacted query bundles and the exact JSON results of CLI verification and citation. [All five pins](proof/pins.json) are included. Mask 15 selects all four edits.

| Release field | Value |
| --- | --- |
| SHA-256 | `2d49ab40825b1cb078e4725ba8f9de3748b5f02df331113f3585782f7fbac912` |
| State root | `sha256-c165ce3a793720e13d40a7e538781b3bdfd3081062b5fe29cb66ab0c53db626f` |
| Running total | [Query bundle](proof/15/total.receipt.json) · [Verify and cite output](proof/15/commands.json) |

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/15/total.receipt.json --pack proof/15/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/15/total.receipt.json --pack proof/15/files.v5
```

To produce independent receipts from the bundled example, run `node bin/record.mjs my-proof` and `node bin/check.mjs my-proof`. The recorder uses `@knolo/box` with only the files scope, compares `@knolo/tools` with a fresh `@knolo/mcp` stdio process, then runs `knolo receipt export --redact`, `verify` and `cite` with CLI 6.2.11. Timestamps, durations, receipt IDs and bundle hashes may change between recordings. The image pins, plans, ranked object IDs, returned byte ranges and observed outcomes must agree. The [upstream guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) covers the bundle format.

## License and disclosure

[Apache-2.0](LICENSE). The original code, teaching material, synthetic fixtures and tests were produced by Codex, an AI coding agent. The demonstration uses public Knolo packages. All queries and sources in this repository are intended for publication. No personal knowledge stores, conversations or transcripts are used.
