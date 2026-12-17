# Site text

The text of the site lives in these markdown files. The plain site and the
terminal site both read them, so an edit here shows up in both places.

| File | Plain site | Terminal |
| --- | --- | --- |
| `about.md` | About (home) page | `about`, `cat about.txt` |
| `research/*.md` | Research page | `cat research/<file>.md` |
| `cv.md` | CV page (and its Save as PDF) | `cv`, `cat cv.md` |

## about.md

Plain paragraphs separated by blank lines. Inline formatting works (see below).

## research/*.md

Each file is one research project:

```markdown
# Project title

*Role · Group, Institution · years*

One or more paragraphs about the project.

## Papers

Author, A. (2026). Title. *Journal*, 1, 1–10. [[pdf]](/pubs/file.pdf)

## Talks

- One list item per talk
```

- The first line, `# ...`, is the title. The italic line right after it is the
  subtitle (role, place, years).
- Sections (`## ...`) are optional and can have any name: Papers, Talks,
  Awards… A section holds paragraphs or a `- ` list.

To add or reorder projects, edit `RESEARCH_FILES` at the top of
`assets/content.js`.

## cv.md

```markdown
# Your Name

## Section name

### Entry title | Place — 2024–present
A detail line
Another detail line
- A bullet

A paragraph, such as a citation. Each line stays on its own line.

- A list outside an entry (shown in two columns)
```

- `## ...` starts a section; its name goes in the left column.
- `### ...` starts an entry. Text after the last ` — ` (space, em dash,
  space) is the date, shown on the right. The entry runs until the next
  heading: each line under it is a detail line, `- ` lines are bullets.
- Outside entries, paragraphs are separated by blank lines, and each line
  stays on its own line (no joining), so contact lines can be stacked.

To make the PDF, open the CV page and click Save as PDF (it opens the print
dialog; choose Save as PDF there).

## Inline formatting

`*italic*`, `**bold**`, and links `[text](url)`. Write `[[pdf]](url)` to show
the link as `[pdf]`.

## Don't

Do not start a file with `---` front matter: GitHub Pages would convert it to
HTML and the pages could no longer load it.
