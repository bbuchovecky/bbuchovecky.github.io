// Site text, shared by the plain site and the terminal.
// The text lives in markdown files under content/ (format: content/README.md):
// about.md for the About page, research/*.md for the Research page, cv.md
// for the CV page, whose publications come from publications.bib (read by
// assets/bibtex.js, which must be loaded first on pages that show the CV).
// This file loads and parses them; each page renders the parsed result.
(() => {
  // Research projects in display order. Add a file name here to add one.
  const RESEARCH_FILES = [
    'evapotranspiration.md',
    'co2-plants-itcz.md',
    'phytoplankton-predictability.md',
  ];
  const DIR = '/content/';

  // Inline markdown: [text](url), **bold**, *italic*, _italic_.
  // Link text may hold one level of brackets, so [[pdf]](url) shows "[pdf]".
  const INLINE = /\[((?:[^[\]]|\[[^\]]*\])+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*(.+?)\*|(?<!\w)_(.+?)_(?!\w)/g;

  function parseInline(text) {
    const tokens = [];
    let last = 0;
    for (const m of text.matchAll(INLINE)) {
      if (m.index > last) tokens.push({ text: text.slice(last, m.index) });
      if (m[1] != null) tokens.push({ href: m[2], label: m[1] });
      else if (m[3] != null) tokens.push({ strong: m[3] });
      else tokens.push({ em: m[4] != null ? m[4] : m[5] });
      last = m.index + m[0].length;
    }
    if (last < text.length) tokens.push({ text: text.slice(last) });
    return tokens;
  }

  // Parse one entry into
  // { title, meta, body: [para], sections: [{ heading, paras, items }] }
  // where each para / item is a list of inline tokens.
  function parse(md) {
    const entry = { title: '', meta: null, body: [], sections: [] };
    let section = null;
    let para = [];
    const flush = () => {
      if (!para.length) return;
      const text = para.join(' ');
      para = [];
      if (!section && !entry.meta && !entry.body.length && /^\*[^*].*\*$/.test(text)) {
        entry.meta = parseInline(text.slice(1, -1));
      } else {
        (section ? section.paras : entry.body).push(parseInline(text));
      }
    };
    const src = md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
    src.split('\n').forEach((raw) => {
      const ln = raw.trim();
      let m;
      if (!ln) flush();
      else if ((m = ln.match(/^#\s+(.*)$/))) { flush(); entry.title = m[1]; }
      else if ((m = ln.match(/^#{2,}\s+(.*)$/))) {
        flush();
        section = { heading: m[1], paras: [], items: [] };
        entry.sections.push(section);
      } else if ((m = ln.match(/^[-*+]\s+(.*)$/))) {
        flush();
        if (!section) {
          // A list before any heading: keep it, in a section with no heading.
          section = { heading: null, paras: [], items: [] };
          entry.sections.push(section);
        }
        section.items.push(parseInline(m[1]));
      } else para.push(ln);
    });
    flush();
    return entry;
  }

  // Parse the CV into
  // { name, sections: [{ heading, blocks }] } where a block is one of
  //   { type: 'entry', title, date, lines, items }  from '### Title — date'
  //   { type: 'para', lines }                       text; each line kept as a line
  //   { type: 'list', items }                       '- ' items
  //   { type: 'bib', file }                         '{publications.bib}' alone on a line
  // An entry runs until the next heading. Lines, items, title and date are
  // inline tokens (date may be null).
  function parseCV(md) {
    const cv = { name: '', sections: [] };
    let section = null;
    let entry = null;
    let open = null; // the para or list block being filled outside an entry
    const ensureSection = () => {
      if (!section) {
        section = { heading: null, blocks: [] };
        cv.sections.push(section);
      }
      return section;
    };
    md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n').forEach((raw) => {
      const ln = raw.trim();
      let m;
      if (!ln) { open = null; return; }
      if ((m = ln.match(/^#\s+(.*)$/))) {
        cv.name = m[1];
        entry = open = null;
      } else if ((m = ln.match(/^##\s+(.*)$/))) {
        section = { heading: m[1], blocks: [] };
        cv.sections.push(section);
        entry = open = null;
      } else if ((m = ln.match(/^\{([\w.-]+\.bib)\}$/))) {
        ensureSection().blocks.push({ type: 'bib', file: m[1] });
        entry = open = null;
      } else if ((m = ln.match(/^###\s+(.*)$/))) {
        const cut = m[1].lastIndexOf(' — ');
        entry = {
          type: 'entry',
          title: parseInline(cut >= 0 ? m[1].slice(0, cut) : m[1]),
          date: cut >= 0 ? parseInline(m[1].slice(cut + 3)) : null,
          lines: [],
          items: [],
        };
        ensureSection().blocks.push(entry);
        open = null;
      } else if ((m = ln.match(/^[-*+]\s+(.*)$/))) {
        if (entry) entry.items.push(parseInline(m[1]));
        else {
          if (!open || open.type !== 'list') {
            open = { type: 'list', items: [] };
            ensureSection().blocks.push(open);
          }
          open.items.push(parseInline(m[1]));
        }
      } else if (entry) {
        entry.lines.push(parseInline(ln));
      } else {
        if (!open || open.type !== 'para') {
          open = { type: 'para', lines: [] };
          ensureSection().blocks.push(open);
        }
        open.lines.push(parseInline(ln));
      }
    });
    return cv;
  }

  const cache = {};
  // path is relative to content/, e.g. 'about.md' or 'research/evapotranspiration.md'.
  function load(path, parser = parse) {
    if (!cache[path]) {
      cache[path] = fetch(DIR + path)
        .then((r) => {
          if (!r.ok) throw new Error(path + ': HTTP ' + r.status);
          return r.text();
        })
        .then(parser);
      cache[path].catch(() => { delete cache[path]; });
    }
    return cache[path];
  }

  // Load the CV, with each 'bib' block replaced by one paragraph per
  // publication, so pages only need to know about the other block types.
  let cvPromise = null;
  const LOCAL = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  function loadCV() {
    if (!cvPromise) {
      cvPromise = load('cv.md', parseCV).then(async (cv) => ({
        ...cv,
        sections: await Promise.all(cv.sections.map(async (sec) => ({
          ...sec,
          blocks: (await Promise.all(sec.blocks.map((b) => (b.type === 'bib' ? loadBib(b.file) : [b])))).flat(),
        }))),
      }));
      cvPromise.catch(() => { cvPromise = null; });
    }
    return cvPromise;
  }

  function loadBib(file) {
    const para = (tokens) => ({ type: 'para', lines: [tokens] });
    return load(file, window.BibTeX.read).then(({ citations, problems }) => {
      problems.forEach((p) => console.warn(file + ': ' + p));
      // Show problems on the page only when previewing locally.
      const notes = LOCAL ? problems.map((p) => para([{ strong: file + ': ' }, { text: p + '. (Shown only in local preview.)' }])) : [];
      return [...notes, ...citations.map(para)];
    }, () => [para([{ text: 'The publication list could not be loaded. ' }, { href: DIR + file, label: 'Open the BibTeX file' }])]);
  }

  // Default link: external links open in a new tab.
  function defaultLink(href, label) {
    const a = document.createElement('a');
    a.textContent = label;
    a.href = href;
    if (/^https?:/.test(href)) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    return a;
  }

  // Render inline tokens to a DocumentFragment. makeLink(href, label) builds
  // each link, so a page can style links its own way.
  function render(tokens, makeLink = defaultLink) {
    const frag = document.createDocumentFragment();
    tokens.forEach((t) => {
      if (t.text != null) frag.append(t.text);
      else if (t.href != null) frag.append(makeLink(t.href, t.label));
      else {
        const e = document.createElement(t.strong != null ? 'strong' : 'em');
        e.textContent = t.strong != null ? t.strong : t.em;
        frag.append(e);
      }
    });
    return frag;
  }

  const research = (file) => 'research/' + file;

  window.SiteContent = {
    url: (path) => DIR + path,
    load,
    loadCV,
    parse,
    parseCV,
    render,
    research: {
      files: RESEARCH_FILES.slice(),
      load: (file) => load(research(file)),
      loadAll: () => Promise.all(RESEARCH_FILES.map((f) => load(research(f)))),
    },
  };
})();
