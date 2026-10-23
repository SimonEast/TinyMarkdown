# Inline Formatting (Bold, Italics, Line Breaks)

Type: task
Status: ready-for-agent
Blocked by: 08

## What to build

Implement inline text styling modules: `bold`, `italics`, and `brs`. Each module registers an inline phase hook (`string => string`) using safe, non-backtracking regular expressions to prevent ReDoS.

## Acceptance criteria

- [ ] `bold` module transforms `**text**` and `__text__` into `<strong>text</strong>`.
- [ ] `italics` module transforms `*text*` and `_text_` into `<em>text</em>`.
- [ ] Handles nested bold and italics (e.g. `***bold italic***` or `**_bold italic_**`).
- [ ] `brs` module converts two trailing spaces or a trailing backslash at line end into `<br>\n`.
- [ ] Uses negated character class regex patterns (`[^*]+`, `[^_]+`) to avoid catastrophic backtracking.
- [ ] Unit tests verify formatting within paragraphs and ensure stashed `\u001A` sentinels are untouched.
