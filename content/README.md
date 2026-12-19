# Site text

The text of the site lives in these markdown files. The plain site and the
terminal site both read them, so an edit here shows up in both places.

| File | Plain site | Terminal |
| --- | --- | --- |
| `about.md` | About (home) page | `about`, `cat about.txt` |
| `research/*.md` | Research page | `cat research/<file>.md` |
| `cv.md` | CV page (and its Save as PDF) | `cv`, `cat cv.md` |
| `publications.bib` | Publications on the CV | `cv`, `cat cv.md` |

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

## publications.bib

A normal BibTeX file. To update the publications, replace this file (keep the
name) or edit it. The line `{publications.bib}` in `cv.md` marks where the list
goes.

- Papers are always listed newest first, by `year` and then `month`, whatever
  their order in the file. Papers from the same year with no month keep the
  order of the file. An entry whose year is a word, like `year = {in press}`,
  goes at the top.
- My name is bold (`ME` at the top of `assets/bibtex.js`).
- Shown: authors (initials are made from full names), year, title, journal,
  volume, pages (or `eid`), and the `doi` as a link (or `url` if there is no
  DOI). Everything else in an entry is ignored.
- Titles keep the capitalization they have in the file.
- LaTeX accents (`{\"o}`), `CO$_2$` (or plain `CO2`) and `@string` abbreviations
  work.
- A paper exported before it is in an issue (`volume = {-1}`, `number = {aop}`)
  shows as "early online release". Update the entry once it has pages.
- If an entry has a mistake, such as a missing brace, the others still show.
  Preview the CV locally to see a note about what went wrong; on the live site
  it only goes to the browser console.

## Inline formatting

`*italic*`, `**bold**`, and links `[text](url)`. Write `[[pdf]](url)` to show
the link as `[pdf]`.

## Don't

Do not start a file with `---` front matter: GitHub Pages would convert it to
HTML and the pages could no longer load it.
