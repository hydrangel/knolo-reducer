# Bring a documentation change

Use a small, trusted local folder with an explicit manifest and regular UTF-8 files. No directory scan or version-control operation touches the source tree. Copy only the pages needed to reproduce the search.

```json
{
  "title": "Handbook revision",
  "base": ["intro.md", "tips.md"],
  "edits": [
    {"id":"A", "label":"Change heading", "files":{"intro.md":"new-intro.md"}},
    {"id":"B", "label":"Move tips", "files":{"tips.md":null,"notes.md":"tips.md"}}
  ],
  "checks": [
    {"id":"find", "query":"late print pickup", "limit":2,
     "source":["tips.md","notes.md"], "includes":"bring your ticket"}
  ]
}
```

- Each base filename names both an input and a published page. In an edit the key is the published name. A value names a file next to the manifest. Use `null` to remove a base page. All changes within one edit move together.
- Every target belongs to at most one edit. Group dependent changes into the same edit. Every combination must leave at least one document. The reducer rejects unchanged replacements, missing removals, invalid UTF-8, symlinks and empty inputs. It normalizes CRLF to LF. Use lowercase ASCII filenames ending in `.md` or `.txt`, with digits, dashes or underscores inside the name.
- Set one or more allowed source names and one literal snippet per query. A matching filename in one hit and matching text in another do not satisfy the check. Search mode, order, result roots, source IDs and byte intervals are preserved in the JSON. Queries use the installed Knolo text search semantics.
- There can be 1–8 edits, 1–12 checks, 1–8 hits per query, up to 64 base pages and 64 changed paths. Each input page is limited to 32 KiB. Keep the folder stable while it is read. Respect rights to all inputs.
- No custom file contents are executed. The SQLite command only runs the fixed teaching examples in this repository. No custom case is exported as an Apache-licensed pack. `bin/record.mjs` records the bundled case only.

## Reading a result

Bit 0 selects the first edit, bit 1 the second, and so on. Mask 0 is the unchanged pack. With four edits, mask 13 selects A, C and D. Each mask uses a new temporary files-only Box and audit directory. An incomplete build, omitted page, unexpected pin or failed search aborts the run.

`checks[i].failures` contains minimal sets of **included edits** that cause that check to miss. A baseline failure is represented by `null`. An empty array means the check always passes. `rollbacks` contains minimal sets of **removed edits** that make all checks pass. `[0]` means the full release already passes. `[]` means no tested combination works.

Given n edits, the program builds 2ⁿ images sequentially. For each failure and each potential rollback it considers all proper subsets. The subset step takes at most O(3ⁿ) per check. For a larger release, group related edits first. Conclusions apply to the supplied grouping, hit limits, policies, package versions and query suite. They do not establish relevance for arbitrary questions.

## Sharing

The local HTML embeds the same report as JSON. It works without JavaScript dependencies, a server or a network connection. It needs local JavaScript enabled for interaction. Inputs, query text, expected excerpts and result filenames can be confidential. Even a redacted Knolo query bundle retains the query text. Keep reports local unless you have reviewed each field.
