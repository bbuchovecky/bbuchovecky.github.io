// Command-line front end for the site.
// A tiny virtual file system plus a handful of commands. Every command a
// visitor might want is also clickable, so typing is optional.
(() => {
  const out = document.getElementById('term-output');
  const body = document.getElementById('term-body');
  const form = document.getElementById('term-form');
  const input = document.getElementById('term-input');
  const promptEl = document.getElementById('term-prompt');
  const barPath = document.getElementById('term-bar-path');
  const chips = document.getElementById('term-chips');

  const EMAIL = ['bbucho', 'uw.edu'].join('@');
  const CV_URL = '/cv.html'; // printable CV page (Save as PDF)
  const GRL_URL = '/pubs/buchovecky2023_so_predict.pdf';
  const JCLI_URL = '/pubs/buchovecky2026_ppe_et_precip.pdf';

  let cwd = '~';
  const history = [];
  let histIdx = 0;

  // ---------------------------------------------------------------
  // DOM helpers
  // ---------------------------------------------------------------
  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Build inline content from parts: strings, nodes, or
  // {cmd, label} (clickable command) / {href, label} (link).
  function inline(parts) {
    const frag = document.createDocumentFragment();
    parts.forEach((p) => {
      if (p == null) return;
      if (typeof p === 'string') frag.append(p);
      else if (p instanceof Node) frag.append(p);
      else if (p.cmd) frag.append(cmd(p.cmd, p.label));
      else if (p.href) frag.append(link(p.href, p.label));
    });
    return frag;
  }

  function cmd(command, label) {
    const b = h('button', 'cmd', label || command);
    b.type = 'button';
    b.dataset.cmd = command;
    return b;
  }

  function link(href, label) {
    const a = h('a', null, label || href);
    a.href = href;
    if (/^https?:/.test(href)) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    return a;
  }

  function line(parts, cls) {
    const d = h('div', 'ln' + (cls ? ' ' + cls : ''));
    d.append(inline(Array.isArray(parts) ? parts : [parts]));
    out.append(d);
    return d;
  }
  const para = (...parts) => line(parts, 'para');
  const err = (text) => line(text, 'ln-err');
  const dim = (parts) => line(parts, 'ln-dim');
  const blank = () => line('');

  function block(node) {
    out.append(node);
    return node;
  }

  function scrollToEnd() {
    body.scrollTop = body.scrollHeight;
  }

  // ---------------------------------------------------------------
  // Virtual file system
  // ---------------------------------------------------------------
  const FS = {
    '~': ['about.txt', 'research/', 'papers/', 'cv.md', 'contact.txt', 'ben.nc', 'research.sh', 'et_experiment.sh'],
    '~/research': window.SiteContent.research.files,
    '~/papers': ['buchovecky2026_jcli.pdf', 'buchovecky2023_grl.pdf'],
  };

  const FILES = {
    '~/about.txt': () => showAbout(),
    '~/contact.txt': () => showContact(),
    '~/cv.md': () => showCV(),
    '~/ben.nc': () => {
      err('cat: ben.nc: binary file (NetCDF)');
      dim(['try ', { cmd: 'ncdump -h ben.nc' }]);
    },
    '~/research.sh': () => showScript(),
    '~/et_experiment.sh': () => etUsage(),
    '~/papers/buchovecky2026_jcli.pdf': () => openUrl(JCLI_URL, 'buchovecky2026_jcli.pdf'),
    '~/papers/buchovecky2023_grl.pdf': () => openUrl(GRL_URL, 'buchovecky2023_grl.pdf'),
  };
  window.SiteContent.research.files.forEach((f) => {
    FILES['~/research/' + f] = () => showResearch(f);
  });

  function resolve(path) {
    if (!path || path === '~' || path === '/') return '~';
    let parts = path.startsWith('~') ? path.slice(1).split('/') : (cwd + '/' + path).slice(1).split('/');
    if (path.startsWith('/')) parts = path.split('/');
    const stack = [];
    parts.forEach((p) => {
      if (!p || p === '.') return;
      if (p === '..') stack.pop();
      else stack.push(p);
    });
    return '~' + (stack.length ? '/' + stack.join('/') : '');
  }
  const isDir = (p) => Object.prototype.hasOwnProperty.call(FS, p);
  const isFile = (p) => Object.prototype.hasOwnProperty.call(FILES, p);
  const relPath = (p) => (cwd === '~' ? p.replace(/^~\//, '') : p.startsWith(cwd + '/') ? p.slice(cwd.length + 1) : p);

  function openUrl(url, name) {
    const w = window.open(url, '_blank', 'noopener');
    line(['opening ', link(url, name), w ? ' in a new tab…' : ' (pop-up blocked: click the link)']);
  }

  // ---------------------------------------------------------------
  // Content
  // ---------------------------------------------------------------
  // Text shared with the plain site lives in markdown under content/
  // (see assets/content.js). Output goes in a box added right away, so it
  // keeps its place even though the file loads asynchronously.
  function mdBlock(path, fill, loader = window.SiteContent.load) {
    const box = block(h('div'));
    const add = (cls, ...nodes) => {
      const d = h('div', 'ln' + (cls ? ' ' + cls : ''));
      d.append(...nodes);
      box.append(d);
    };
    const md = (tokens) => window.SiteContent.render(tokens, link);
    loader(path).then((r) => fill(r, add, md), () => {
      add('ln-err', 'cat: ' + path.replace(/^about\.md$/, 'about.txt') + ': could not be read (try reloading the page)');
    }).then(() => {
      if (box === out.lastElementChild) scrollToEnd();
    });
  }

  function showAbout() {
    mdBlock('about.md', (r, add, md) => {
      r.body.forEach((p) => add('para', md(p)));
      add('ln-dim', inline(['next: ', { cmd: 'ls research' }, '  ', { cmd: 'cv' }]));
    });
  }

  function showContact() {
    const rows = [
      ['email', link('mailto:' + EMAIL, EMAIL)],
      ['github', link('https://github.com/bbuchovecky', 'github.com/bbuchovecky')],
      ['scholar', link('https://scholar.google.com/citations?user=ekSmfgkAAAAJ&hl', 'Google Scholar')],
      ['linkedin', link('https://www.linkedin.com/in/bbuchovecky', 'linkedin.com/in/bbuchovecky')],
    ];
    const grid = h('div', 'help-grid');
    rows.forEach(([k, v]) => {
      grid.append(h('span', 'ln-dim', k), v);
    });
    block(grid);
  }

  function showCV() {
    mdBlock('cv.md', (cv, add, md) => {
      add('prompt-user', '# ' + cv.name);
      cv.sections.forEach((sec) => {
        add('');
        if (sec.heading) add('prompt-user', '## ' + sec.heading);
        sec.blocks.forEach((b) => {
          if (b.type === 'para') b.lines.forEach((t) => add('para', md(t)));
          else if (b.type === 'list') b.items.forEach((t) => add('ln-dim', '  · ', md(t)));
          else {
            const date = h('span', 'ln-dim');
            if (b.date) date.append('  ·  ', md(b.date));
            add(null, md(b.title), date);
            b.lines.forEach((t) => add('ln-dim', '  ', md(t)));
            b.items.forEach((t) => add('ln-dim', '    · ', md(t)));
          }
        });
      });
      add('');
      add('ln-dim', 'printable version: ', link(CV_URL, 'cv.html'), ' (Save as PDF)');
    }, () => window.SiteContent.loadCV());
  }

  function showResearch(file) {
    mdBlock('research/' + file, (r, add, md) => {
      add('prompt-user', '# ' + r.title);
      if (r.meta) add('ln-dim', md(r.meta));
      r.body.forEach((p) => add('para', md(p)));
      r.sections.forEach((sec) => {
        sec.paras.forEach((p) => add('para', md(p)));
        sec.items.forEach((it) => add('ln-dim', '  · ', md(it)));
      });
    });
  }

  function showScript() {
    const pre = h('div', 'ln ln-pre ln-dim');
    pre.textContent = [
      '#!/bin/bash',
      '#PBS -N research',
      '#PBS -q main',
      '#PBS -l walltime=05:00:00:00   # a PhD',
      '',
      'for project in research/*.md; do',
      '  ./think_hard "$project" && ./write_it_up "$project"',
      'done',
    ].join('\n');
    block(pre);
    dim(['run it: ', { cmd: 'qsub research.sh' }]);
  }

  function ncdump() {
    const pre = h('div', 'ln ln-pre');
    pre.textContent = [
      'netcdf ben {',
      'dimensions:',
      '\ttime = UNLIMITED ; // (2019-present)',
      'variables:',
      '\tfloat evapotranspiration(time) ;',
      '\t\tevapotranspiration:units = "mm day-1" ;',
      '\t\tevapotranspiration:long_name = "main research interest" ;',
      '\tfloat precipitation(time) ;',
      '\t\tprecipitation:long_name = "what ET does to it" ;',
      '\tfloat curiosity(time) ;',
      '\t\tcuriosity:units = "1" ;',
      '\t\tcuriosity:valid_min = 0.f ;',
      '',
      '// global attributes:',
      '\t\t:title = "Ben Buchovecky" ;',
      '\t\t:institution = "University of Washington, Atmospheric and Climate Science" ;',
      '\t\t:advisor = "Abby Swann" ;',
      '\t\t:source = "Princeton University, B.A. Geosciences (2023)" ;',
      '\t\t:model = "CESM2" ;',
      '\t\t:skills = "Python, Git, shell, NCL, MATLAB, HPC" ;',
      '\t\t:Conventions = "CF-1.8 (loosely)" ;',
      '\t\t:contact = "' + EMAIL + '" ;',
      '}',
    ].join('\n');
    block(pre);
  }

  // Text version of the ET figure on interactive.html (numbers: assets/et-knob.js).
  function etUsage() {
    const { RANGE } = window.ETKnob;
    line('usage: ./et_experiment.sh <change in land ET, mm/yr>   (-' + RANGE + ' to ' + RANGE + ')');
    dim(['less ET: ', { cmd: './et_experiment.sh -30' }, '   more ET: ', { cmd: './et_experiment.sh 30' }]);
    dim(['or use the slider: ', link('/interactive.html#et-knob', 'interactive version')]);
  }

  function etExperiment(args) {
    if (cwd !== '~') return err('./et_experiment.sh: No such file or directory');
    if (!args.length) return etUsage();
    const { RANGE, respond, describe, signed } = window.ETKnob;
    const et = Number(args[0].replace('−', '-'));
    if (!Number.isFinite(et)) {
      err('et_experiment.sh: ' + args[0] + ': not a number');
      return etUsage();
    }
    if (Math.abs(et) > RANGE) {
      err('et_experiment.sh: ' + args[0] + ': outside the range the ensemble covers');
      return etUsage();
    }
    const r = respond(et);
    // Bars share one scale: 16 characters is the largest ET change.
    const bar = (v) => {
      const n = Math.round((Math.abs(v) / RANGE) * 16);
      return (v < 0 ? '█'.repeat(n) : '').padStart(16) + '│' + (v > 0 ? '█'.repeat(n) : '').padEnd(16);
    };
    const row = (label, v) => label.padEnd(15) + bar(v) + signed(v).padStart(5) + ' mm/yr';
    const pre = h('div', 'ln ln-pre');
    pre.textContent = [
      row('ET', r.et),
      row('+ from ocean', r.convergence),
      row('= precipitation', r.precipitation),
      '',
      'temperature ' + signed(r.warming, 1) + ' °C, relative humidity ' + signed(r.humidity, 1) + '%',
    ].join('\n');
    block(pre);
    if (et) para(describe(r));
    dim(['land-average changes, CESM2 ensemble fits in ', link('https://doi.org/10.1175/JCLI-D-25-0739.1', 'Buchovecky et al. (2026)'), '  ', link('/interactive.html#et-knob', 'interactive version')]);
  }

  function qsub(args) {
    if (args[0] !== 'research.sh') {
      err('qsub: ' + (args[0] ? args[0] + ': no such job script' : 'missing job script'));
      dim(['try ', { cmd: 'qsub research.sh' }]);
      return;
    }
    const id = 1000000 + Math.floor(Math.random() * 8999999);
    line(id + '.desched1');
    dim('job queued on main… (estimated wait: shorter than a real one)');
    input.disabled = true;
    setTimeout(() => {
      line('job ' + id + ' finished, exit status 0. output:');
      listDir('~/research');
      input.disabled = false;
      input.focus({ preventScroll: true });
      scrollToEnd();
    }, 900);
  }

  // ---------------------------------------------------------------
  // Commands
  // ---------------------------------------------------------------
  const HELP = [
    ['about', 'who I am'],
    ['research', 'what I work on'],
    ['cv', 'my CV (printable PDF on the plain site)'],
    ['contact', 'email, GitHub, Scholar, LinkedIn'],
    ['ls', 'list files (also cd, cat, open, pwd)'],
    ['ncdump -h ben.nc', 'metadata, the NetCDF way'],
    ['qsub research.sh', 'submit a job to the queue'],
    ['./et_experiment.sh', 'change land evapotranspiration, see what happens'],
    ['theme', 'theme auto | light | dark'],
    ['clear', 'clear the screen (also history, exit)'],
  ];

  function showHelp() {
    const grid = h('div', 'help-grid');
    HELP.forEach(([c, d]) => grid.append(h('span', null).appendChild(cmd(c)).parentNode, h('span', 'ln-dim', d)));
    block(grid);
    const tip = h('div', 'ln ln-dim');
    tip.append('Tab completes, ↑/↓ recall history, Ctrl+L clears.');
    block(tip);
  }

  function listDir(path) {
    const grid = h('div', 'ls-grid');
    FS[path].forEach((name) => {
      const full = path + '/' + name.replace(/\/$/, '');
      const shown = relPath(full) + (name.endsWith('/') ? '/' : '');
      const label = name;
      let c;
      if (name.endsWith('/')) c = 'ls ' + shown;
      else if (name === 'ben.nc') c = 'ncdump -h ' + shown;
      else if (name === 'et_experiment.sh') c = './et_experiment.sh';
      else if (name.endsWith('.pdf')) c = 'open ' + shown;
      else c = 'cat ' + shown;
      const b = cmd(c, label);
      if (name.endsWith('/')) b.classList.add('dir');
      grid.append(b);
    });
    block(grid);
  }

  function setCwd(p) {
    cwd = p;
    renderPrompt(promptEl, cwd);
    barPath.textContent = cwd;
  }

  function renderPrompt(target, path) {
    target.textContent = '';
    target.append(h('span', 'prompt-user', 'ben@uw'), ':', h('span', 'prompt-path', path), '$');
  }

  const COMMANDS = {
    help: showHelp,
    '?': showHelp,
    about: () => showAbout(),
    whoami: () => {
      line('ben: PhD student, Atmospheric and Climate Science, University of Washington');
      dim(['more: ', { cmd: 'about' }]);
    },
    research: () => {
      listDir('~/research');
      dim('click a file, or cat it');
    },
    cv: () => showCV(),
    contact: showContact,
    email: () => {
      window.location.href = 'mailto:' + EMAIL;
      line(['opening your mail app… (', link('mailto:' + EMAIL, EMAIL), ')']);
    },
    pwd: () => line(cwd.replace('~', '/home/ben')),
    ls: (args) => {
      const target = resolve(args.find((a) => !a.startsWith('-')) || '.');
      if (isDir(target)) listDir(target);
      else if (isFile(target)) line(relPath(target));
      else err('ls: ' + args[0] + ': No such file or directory');
    },
    cd: (args) => {
      const target = resolve(args[0] || '~');
      if (isDir(target)) setCwd(target);
      else if (isFile(target)) err('cd: ' + args[0] + ': Not a directory');
      else err('cd: ' + args[0] + ': No such file or directory');
    },
    cat: (args) => {
      if (!args.length) return err('cat: missing file operand');
      args.forEach((a) => {
        const target = resolve(a);
        if (isFile(target)) FILES[target]();
        else if (isDir(target)) err('cat: ' + a + ': Is a directory');
        else err('cat: ' + a + ': No such file or directory');
      });
    },
    open: (args) => {
      if (!args.length) return err('open: missing file operand');
      const target = resolve(args[0]);
      if (isFile(target)) FILES[target]();
      else if (isDir(target)) listDir(target);
      else err('open: ' + args[0] + ': No such file or directory');
    },
    ncdump: (args) => {
      const file = args.filter((a) => !a.startsWith('-'))[0];
      if (!file) return err('usage: ncdump -h ben.nc');
      if (resolve(file) !== '~/ben.nc') return err('ncdump: ' + file + ': not a NetCDF file');
      ncdump();
    },
    qsub,
    './et_experiment.sh': etExperiment,
    theme: (args) => {
      const mode = args[0];
      if (!mode) return line('theme: ' + window.siteTheme.get() + '  (theme auto | light | dark)');
      if (!['auto', 'light', 'dark'].includes(mode)) return err('theme: expected auto, light or dark');
      window.siteTheme.set(mode);
      line('theme set to ' + mode);
    },
    history: () => history.forEach((c, i) => line([String(i + 1).padStart(4) + '  ', cmd(c)])),
    clear: () => { out.textContent = ''; },
    echo: (args) => line(args.join(' ')),
    sudo: () => err('ben is not in the sudoers file. This incident will be reported.'),
    exit: () => {
      line('logout');
      setTimeout(() => { window.location.href = '/'; }, 400);
    },
  };

  // ---------------------------------------------------------------
  // Running commands
  // ---------------------------------------------------------------
  function echo(text) {
    const d = h('div', 'ln ln-echo');
    const p = h('span');
    renderPrompt(p, cwd);
    d.append(p, ' ', text);
    out.append(d);
  }

  function run(raw) {
    const text = raw.trim();
    echo(text);
    if (text) {
      if (history[history.length - 1] !== text) history.push(text);
      histIdx = history.length;
      const [name, ...args] = text.split(/\s+/);
      const fn = COMMANDS[name.toLowerCase()];
      if (fn) fn(args);
      else {
        err(name + ': command not found');
        dim(['type ', { cmd: 'help' }, ' for a list of commands']);
      }
    }
    scrollToEnd();
  }

  // ---------------------------------------------------------------
  // Tab completion
  // ---------------------------------------------------------------
  function complete() {
    const value = input.value;
    const tokens = value.split(/\s+/);
    const last = tokens[tokens.length - 1];
    let options;
    if (tokens.length === 1) {
      options = Object.keys(COMMANDS).filter((c) => c.startsWith(last) && c !== '?');
    } else {
      const slash = last.lastIndexOf('/');
      const dirPart = slash >= 0 ? last.slice(0, slash + 1) : '';
      const base = slash >= 0 ? last.slice(slash + 1) : last;
      const dir = resolve(dirPart || '.');
      if (tokens[0] === 'theme') options = ['auto', 'light', 'dark'].filter((f) => f.startsWith(last));
      else options = isDir(dir) ? FS[dir].filter((n) => n.startsWith(base)).map((n) => dirPart + n) : [];
    }
    if (options.length === 1) {
      tokens[tokens.length - 1] = options[0];
      input.value = tokens.join(' ') + (options[0].endsWith('/') ? '' : ' ');
    } else if (options.length > 1) {
      // Extend to the common prefix, then show the choices.
      let prefix = options[0];
      options.forEach((o) => { while (!o.startsWith(prefix)) prefix = prefix.slice(0, -1); });
      tokens[tokens.length - 1] = prefix;
      input.value = tokens.join(' ');
      echo(value);
      dim(options.join('   '));
      scrollToEnd();
    }
  }

  // ---------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value;
    input.value = '';
    run(v);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      complete();
    } else if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      histIdx = Math.max(0, histIdx - 1);
      input.value = history[histIdx];
    } else if (e.key === 'ArrowDown') {
      if (!history.length) return;
      e.preventDefault();
      histIdx = Math.min(history.length, histIdx + 1);
      input.value = history[histIdx] || '';
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      COMMANDS.clear();
    }
  });

  // Clickable commands anywhere in the output or chip bar.
  function onCmdClick(e) {
    const b = e.target.closest('[data-cmd]');
    if (!b) return;
    run(b.dataset.cmd);
    if (finePointer) input.focus({ preventScroll: true });
  }
  out.addEventListener('click', onCmdClick);
  chips.addEventListener('click', onCmdClick);

  // Clicking empty terminal space focuses the prompt (unless selecting text
  // or clicking a link or button).
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  body.addEventListener('click', (e) => {
    if (e.target.closest('a, button, input, select, summary')) return;
    if (String(window.getSelection())) return;
    input.focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------
  ['help', 'about', 'research', 'cv', 'contact'].forEach((c) => {
    const b = h('button', 'chip', c);
    b.type = 'button';
    b.dataset.cmd = c;
    chips.append(b);
  });

  // Fetch the shared markdown early so about/cat print without a wait.
  window.SiteContent.load('about.md').catch(() => {});
  window.SiteContent.loadCV().catch(() => {});
  window.SiteContent.research.loadAll().catch(() => {});

  renderPrompt(promptEl, cwd);
  line(['Ben Buchovecky · PhD student · Atmospheric and Climate Science · University of Washington'], 'prompt-user');
  dim('Last login: ' + new Date().toDateString() + ' on ttys000');
  blank();
  line(['Type ', { cmd: 'help' }, ' to see what you can do here, or start with ', { cmd: 'about' }, ', ', { cmd: 'research' }, ' or ', { cmd: 'cv' }, '.']);
  line(['Prefer clicking around? The ', link('/', 'plain site'), ' has the same content.']);

  if (finePointer) input.focus({ preventScroll: true });
})();
