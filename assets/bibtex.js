// Reads a BibTeX file and formats each entry as a citation.
// Used by assets/content.js for the Publications section of the CV
// (content/publications.bib; see content/README.md).
(() => {
  const ME = 'Buchovecky'; // family name shown in bold in author lists
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  // ---------------------------------------------------------------
  // Parsing
  // ---------------------------------------------------------------
  // Index of the character that closes the group opened at `open`, or -1.
  function closing(src, open) {
    const close = src[open] === '(' ? ')' : '}';
    let depth = 0;
    for (let i = open + 1; i < src.length; i++) {
      if (src[i] === '\\') i++;
      else if (src[i] === close && depth === 0) return i;
      else if (src[i] === '{') depth++;
      else if (src[i] === '}') depth--;
    }
    return -1;
  }

  // Split text on a separator, ignoring separators inside braces.
  function splitOutside(text, separator) {
    const parts = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\\') { i++; continue; }
      if (text[i] === '{') depth++;
      else if (text[i] === '}') depth--;
      else if (depth === 0) {
        separator.lastIndex = i;
        const m = separator.exec(text);
        if (m) {
          parts.push(text.slice(from, i));
          from = i + m[0].length;
          i = from - 1;
        }
      }
    }
    parts.push(text.slice(from));
    return parts.map((p) => p.trim()).filter(Boolean);
  }

  // 'name = value, name = value' to an object. Values may be {braced},
  // "quoted", numbers or @string names, joined with #.
  function parseFields(body, macros) {
    const fields = {};
    const name = /[\s,]*([A-Za-z][\w:.+-]*)\s*=\s*/y;
    let i = 0;
    for (;;) {
      name.lastIndex = i;
      const m = name.exec(body);
      if (!m) break;
      i = name.lastIndex;
      let value = '';
      for (;;) {
        if (body[i] === '{') {
          const end = closing(body, i);
          if (end < 0) return { fields, rest: body.slice(i) };
          value += body.slice(i + 1, end);
          i = end + 1;
        } else if (body[i] === '"') {
          let end = i + 1;
          for (let depth = 0; end < body.length && !(body[end] === '"' && depth === 0); end++) {
            if (body[end] === '\\') end++;
            else if (body[end] === '{') depth++;
            else if (body[end] === '}') depth--;
          }
          if (end >= body.length) return { fields, rest: body.slice(i) };
          value += body.slice(i + 1, end);
          i = end + 1;
        } else {
          const word = /[^\s,#{}"]*/y;
          word.lastIndex = i;
          const w = word.exec(body)[0];
          value += macros[w.toLowerCase()] ?? w;
          i += w.length;
        }
        const join = /\s*#\s*/y;
        join.lastIndex = i;
        if (!join.exec(body)) break;
        i = join.lastIndex;
      }
      const key = m[1].toLowerCase();
      if (!(key in fields)) fields[key] = value.replace(/\s+/g, ' ').trim();
    }
    return { fields, rest: body.slice(i).replace(/[\s,]+/g, '') };
  }

  // Returns { entries: [{ type, key, fields }], problems: [message] }.
  // An entry that cannot be read is reported, and the rest still load.
  function parse(src) {
    const entries = [];
    const problems = [];
    const macros = {};
    const start = /@\s*([A-Za-z]+)\s*([{(])/g;
    let m;
    while ((m = start.exec(src))) {
      const type = m[1].toLowerCase();
      const open = start.lastIndex - 1;
      const end = closing(src, open);
      const body = end < 0 ? src.slice(open + 1) : src.slice(open + 1, end);
      if (type === 'comment' || type === 'preamble') {
        if (end >= 0) start.lastIndex = end + 1;
        continue;
      }
      const label = (/^\s*([^\s,={}]*)/.exec(body) || [])[1] || '(no key)';
      // A missing brace makes an entry swallow the one after it.
      const swallowed = /\n[ \t]*@[A-Za-z]+[ \t]*[{(]/.exec(body);
      if (end < 0 || swallowed) {
        problems.push('"' + label + '" has a missing or extra brace, so it was left out');
        if (swallowed) start.lastIndex = open + 1 + swallowed.index;
        else start.lastIndex = src.length;
        continue;
      }
      start.lastIndex = end + 1;
      if (type === 'string') {
        Object.assign(macros, parseFields(body, macros).fields);
        continue;
      }
      const comma = body.indexOf(',');
      const { fields, rest } = parseFields(comma < 0 ? '' : body.slice(comma + 1), macros);
      if (rest) problems.push('"' + label + '" could not be read past "' + rest.slice(0, 30) + '" (a missing comma?)');
      ['author', 'title'].forEach((f) => {
        if (!fields[f] && !(f === 'author' && fields.editor)) problems.push('"' + label + '" has no ' + f);
      });
      if (fields.title || fields.author) entries.push({ type, key: label, fields });
    }
    return { entries, problems };
  }

  // ---------------------------------------------------------------
  // LaTeX to plain text
  // ---------------------------------------------------------------
  const ACCENTS = {
    '"': '\u0308', "'": '\u0301', '`': '\u0300', '^': '\u0302', '~': '\u0303', '=': '\u0304', '.': '\u0307',
    c: '\u0327', v: '\u030c', u: '\u0306', H: '\u030b', k: '\u0328', r: '\u030a', d: '\u0323', b: '\u0331',
  };
  const SYMBOLS = {
    ss: 'ß', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', aa: 'å', AA: 'Å', o: 'ø', O: 'Ø', l: 'ł', L: 'Ł', i: 'i', j: 'j',
    textendash: '–', textemdash: '—', textquoteright: '’', textquoteleft: '‘', textdegree: '°', degree: '°',
    times: '×', pm: '±', sim: '~', delta: 'δ', Delta: 'Δ', alpha: 'α', beta: 'β', gamma: 'γ', mu: 'μ',
  };
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const digits = (set) => (_, a, b) => [...(a || b)].map((d) => (d === '-' ? (set === SUB ? '₋' : '⁻') : set[d])).join('');
  const accent = (_, mark, a, b) => ((a || b).replace('\\', '') + ACCENTS[mark]).normalize('NFC');

  function plain(text) {
    return (text || '')
      .replace(/\\(["'`^~=.])\s*(?:\{\s*(\\[ij]|[A-Za-z])\s*\}|(\\[ij](?![A-Za-z])|[A-Za-z]))/g, accent)
      .replace(/\\([cvuHkrdb])(?:\s*\{\s*(\\[ij]|[A-Za-z])\s*\}|\s+([A-Za-z]))/g, accent)
      .replace(/<sub>(-?\d+)<\/sub>|\\textsubscript\s*\{(-?\d+)\}/gi, digits(SUB))
      .replace(/<sup>(-?\d+)<\/sup>|\\textsuperscript\s*\{(-?\d+)\}/gi, digits(SUP))
      .replace(/(^|[^\\])\$([^$]*)\$/g, (_, before, math) => before + math
        .replace(/_(?:\{(-?\d+)\}|(\d))/g, digits(SUB))
        .replace(/\^(?:\{(-?\d+)\}|(\d))/g, digits(SUP)))
      .replace(/<\/?[a-z]+>/gi, '')
      .replace(/\\([A-Za-z]+)\*?\s*/g, (_, name) => SYMBOLS[name] ?? '')
      .replace(/&amp;/g, '&')
      .replace(/\bCO2\b/g, 'CO₂')
      .replace(/---/g, '—').replace(/--/g, '–')
      .replace(/``/g, '“').replace(/''/g, '”')
      .replace(/(^|[^\\])~/g, '$1 ')
      .replace(/\\([^A-Za-z])/g, '$1')
      .replace(/[{}]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ---------------------------------------------------------------
  // Citation, as inline tokens (see render in assets/content.js)
  // ---------------------------------------------------------------
  // 'Benjamin G.' to 'B. G.', 'Jean-Pierre' to 'J.-P.', 'ALS' to 'A. L. S.'
  function initials(given) {
    return given.split(/\s+/).filter(Boolean).map((word) => word.split('-').filter(Boolean).map((w) => {
      if (/^\p{Lu}{2,3}$/u.test(w) || /^(\p{L}\.){2,}$/u.test(w)) return [...w.replace(/\./g, '')].join('. ') + '.';
      return [...w][0].toUpperCase() + '.';
    }).join('-')).join(' ');
  }

  function formatName(raw) {
    if (raw[0] === '{' && closing(raw, 0) === raw.length - 1) return plain(raw); // an organization
    const parts = splitOutside(raw, /,/y);
    if (parts.length > 1) {
      const suffix = parts.length > 2 ? ', ' + plain(parts[1]) : '';
      return plain(parts[0]) + ', ' + initials(plain(parts[parts.length - 1])) + suffix;
    }
    const words = splitOutside(raw, /\s+/y).map(plain);
    if (words.length < 2) return words.join('');
    // The family name starts at a lowercase particle (van, de), else is the last word.
    let cut = words.findIndex((w, i) => i > 0 && i < words.length - 1 && /^\p{Ll}/u.test(w));
    if (cut < 0) cut = words.length - 1;
    return words.slice(cut).join(' ') + ', ' + initials(words.slice(0, cut).join(' '));
  }

  // The author list as inline tokens, with ME in bold.
  function formatAuthors(raw) {
    const names = splitOutside(raw, /\s+and\s+/y);
    const others = names[names.length - 1] === 'others';
    if (others) names.pop();
    const tokens = [];
    names.map(formatName).forEach((name, i) => {
      if (i) tokens.push({ text: i === names.length - 1 && !others ? ', & ' : ', ' });
      tokens.push(name.startsWith(ME + ',') ? { strong: name } : { text: name });
    });
    if (others) tokens.push({ text: ', et al.' });
    return tokens;
  }

  const sentence = (text) => (/[.?!]$/.test(text) ? text : text + '.');

  function format({ type, fields: f }) {
    const tokens = [];
    const year = plain(f.year || (f.date || '').slice(0, 4)) || plain(f.pubstate || f.note) || 'n.d.';
    const people = formatAuthors(f.author || f.editor || '');
    tokens.push(...people, { text: (people.length ? ' ' : '') + '(' + year + '). ' + sentence(plain(f.title)) });

    const pages = plain(f.pages || f.eid || f['article-number'] || f.articleno).replace(/(\d)\s*[-–]\s*(?=\d)/g, '$1–');
    const journal = plain(f.journal || f.journaltitle);
    if (journal) {
      tokens.push({ text: ' ' }, { em: journal });
      // Journals export papers not yet in an issue as volume -1, number "aop".
      const early = /^-/.test(f.volume || '') || /^aop$/i.test(f.number || '');
      const where = early ? ['early online release'] : [plain(f.volume), pages].filter(Boolean);
      tokens.push({ text: where.map((x) => ', ' + x).join('') + '.' });
    } else if (f.booktitle) {
      tokens.push({ text: ' In ' }, { em: plain(f.booktitle) }, { text: (pages ? ', ' + pages : '') + '.' });
    } else {
      const thesis = { phdthesis: 'PhD thesis', mastersthesis: 'Master’s thesis' }[type];
      const eprint = f.eprint && plain(f.archiveprefix || f.eprinttype || 'arXiv') + ':' + plain(f.eprint);
      const where = [thesis, plain(f.school || f.institution || f.publisher || f.howpublished) || eprint].filter(Boolean).join(', ');
      if (where) tokens.push({ text: ' ' + sentence(where) });
    }

    const doi = (f.doi || '').replace(/\\(.)/g, '$1').replace(/[{}\s]/g, '').replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:)/i, '');
    const url = (f.url || '').replace(/\\([_&%#~])/g, '$1').replace(/[{}\s]/g, '');
    if (doi) tokens.push({ text: ' ' }, { href: 'https://doi.org/' + encodeURI(doi), label: 'doi:' + doi });
    else if (/^https?:\/\//i.test(url)) tokens.push({ text: ' ' }, { href: url, label: 'link' });
    return tokens;
  }

  // Newest first. Entries with no numeric year (in press, submitted) lead;
  // ties keep the order of the file.
  function sortKey({ fields: f }) {
    const year = parseInt(f.year || f.date, 10);
    const raw = (f.month || (f.date || '').slice(5, 7)).toLowerCase();
    const month = parseInt(raw, 10) || MONTHS.indexOf(raw.slice(0, 3)) + 1;
    return Number.isNaN(year) ? Infinity : year * 100 + month;
  }

  // Text of a .bib file to { citations: [tokens], problems: [message] }.
  function read(src) {
    const { entries, problems } = parse(src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
    const keyed = entries.map((e) => ({ e, k: sortKey(e) }));
    keyed.sort((a, b) => (a.k === b.k ? 0 : b.k > a.k ? 1 : -1));
    return { citations: keyed.map(({ e }) => format(e)), problems };
  }

  window.BibTeX = { read, parse, plain };
})();
