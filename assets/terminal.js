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
  const CV_URL = '/assets/Buchovecky_S2025_CV.pdf';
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
    '~': ['about.txt', 'research/', 'figures/', 'papers/', 'cv.pdf', 'contact.txt', 'ben.nc', 'research.sh'],
    '~/research': ['evapotranspiration.md', 'co2-plants-itcz.md', 'phytoplankton-predictability.md'],
    '~/figures': ['et.fig', 'ensemble.fig'],
    '~/papers': ['buchovecky2026_jcli.pdf', 'buchovecky2023_grl.pdf'],
  };

  const FILES = {
    '~/about.txt': () => showAbout(),
    '~/contact.txt': () => showContact(),
    '~/cv.pdf': () => openUrl(CV_URL, 'cv.pdf'),
    '~/ben.nc': () => {
      err('cat: ben.nc: binary file (NetCDF)');
      dim(['try ', { cmd: 'ncdump -h ben.nc' }]);
    },
    '~/research.sh': () => showScript(),
    '~/research/evapotranspiration.md': () => showResearch('et'),
    '~/research/co2-plants-itcz.md': () => showResearch('itcz'),
    '~/research/phytoplankton-predictability.md': () => showResearch('phyto'),
    '~/figures/et.fig': () => plot('et'),
    '~/figures/ensemble.fig': () => plot('ensemble'),
    '~/papers/buchovecky2026_jcli.pdf': () => openUrl(JCLI_URL, 'buchovecky2026_jcli.pdf'),
    '~/papers/buchovecky2023_grl.pdf': () => openUrl(GRL_URL, 'buchovecky2023_grl.pdf'),
  };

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
  function showAbout() {
    para(
      'I am a PhD student in the ',
      { href: 'https://atmos.uw.edu/', label: 'Department of Atmospheric and Climate Science' },
      ' at the University of Washington, advised by ',
      { href: 'https://www.atmos.washington.edu/~aswann/LabWebsitePublic/', label: 'Abby Swann' },
      '. I am interested in how terrestrial ecosystems modulate climate, with a focus on evapotranspiration. ',
      'I run large ensembles of climate model simulations with ',
      { href: 'https://www.cesm.ucar.edu/models/cesm2', label: 'CESM2' },
      ' to quantify the influence of land surface processes on precipitation and temperature extremes.'
    );
    para(
      'Before UW I earned a B.A. in Geosciences at Princeton. I worked with ',
      { href: 'https://gmacgilchrist.github.io/', label: 'Graeme MacGilchrist' }, ', ',
      { href: 'https://www.gfdl.noaa.gov/mitch-bushuk/', label: 'Mitch Bushuk' }, ', and ',
      { href: 'https://www.ahaumann.net/', label: 'Alexander Haumann' },
      ' on the predictability of Southern Ocean phytoplankton blooms, and with ',
      { href: 'https://vecchi.princeton.edu/', label: 'Gabe Vecchi' },
      ' on how the plant physiological response to CO₂ affects tropical precipitation.'
    );
    dim(['next: ', { cmd: 'ls research' }, '  ', { cmd: 'figures' }, '  ', { cmd: 'cv' }]);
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

  const RESEARCH = {
    et: {
      title: 'Evapotranspiration and climate',
      meta: 'PhD research · Ecoclimate Lab, University of Washington · 2023–present',
      body: [
        'How much does the water plants and soils return to the atmosphere shape the climate we feel? ',
        'I run perturbed-parameter ensembles of CESM2, varying land model parameters to push evapotranspiration (ET) up or down, ',
        'and trace the response through temperature, precipitation and their extremes.',
      ],
      talks: [
        '“A New Coupled PPE Under Transient Forcing to Quantify Drivers of ET”, CESM Land Model & Biogeochemistry Working Group, NCAR, 2025 (talk)',
        '“Precipitation Over Land Decreases with Evapotranspiration-Driven Warming”, AGU Annual Meeting, 2024 (invited talk)',
      ],
      paper: [
        'Buchovecky, B. G., Lambert, F. H., Zarakas, C. M., Laguë, M. M., Koven, C. D., Fung, I. Y., Bonan, D. B., & Swann, A. L. S. (2026). ',
        'Reduced evapotranspiration decreases land precipitation despite enhanced moisture convergence: ',
        'Insights from perturbed parameter ensembles of Earth system models. ',
        h('em', null, 'Journal of Climate'), ', 39, 6939–6954. ',
        { href: 'https://doi.org/10.1175/JCLI-D-25-0739.1', label: '[doi]' }, ' ',
        { href: JCLI_URL, label: '[pdf]' },
      ],
      fig: 'et',
    },
    itcz: {
      title: 'Plant physiology, CO₂ and the ITCZ',
      meta: 'Senior thesis · Vecchi Group, Princeton University · 2022–2023',
      body: [
        'Under higher CO₂, plants partly close their stomata and transpire less. ',
        'I measured how this physiological response shifts tropical precipitation and the ITCZ across 13 CMIP6 models, ',
        'quantified the interhemispheric energy imbalance behind it, and ran GFDL-AM2.5 experiments to look globally and regionally in Africa.',
      ],
      talks: ['Peter W. Stroh ’51 Environmental Thesis Prize, Princeton, 2023'],
      fig: 'et',
    },
    phyto: {
      title: 'Predictability of Southern Ocean phytoplankton blooms',
      meta: 'Research internship · Princeton University & NOAA GFDL · 2021',
      body: [
        'How far ahead can we predict the spring bloom in the Southern Ocean sea-ice zone? ',
        'Using perfect-model experiments with GFDL-ESM2M, I quantified seasonal-to-decadal predictability ',
        'and traced how it propagates from sea ice to biogeochemical fields.',
      ],
      paper: [
        'Buchovecky, B., MacGilchrist, G. A., Bushuk, M., Haumann, F. A., Frölicher, T. L., Le Grix, N., & Dunne, J. (2023). ',
        'Potential predictability of the spring bloom in the Southern Ocean sea ice zone. ',
        h('em', null, 'Geophysical Research Letters'), ', 50, e2023GL105139. ',
        { href: GRL_URL, label: '[pdf]' },
      ],
      fig: 'ensemble',
    },
  };

  function showResearch(key) {
    const r = RESEARCH[key];
    line(['# ', r.title], 'prompt-user');
    dim(r.meta);
    para(...r.body);
    if (r.talks) r.talks.forEach((t) => dim('  · ' + t));
    if (r.paper) para(...r.paper);
    dim(['related figure: ', { cmd: 'plot ' + r.fig }]);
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
    ['figures', 'interactive figures'],
    ['cv', 'open my CV (PDF)'],
    ['contact', 'email, GitHub, Scholar, LinkedIn'],
    ['ls', 'list files (also cd, cat, open, pwd)'],
    ['ncdump -h ben.nc', 'metadata, the NetCDF way'],
    ['qsub research.sh', 'submit a job to the queue'],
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
      else if (name.endsWith('.fig')) c = 'plot ' + name.replace('.fig', '');
      else if (name === 'ben.nc') c = 'ncdump -h ' + shown;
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
    figures: () => {
      listDir('~/figures');
      dim(['click one, or ', { cmd: 'plot et' }, ' / ', { cmd: 'plot ensemble' }]);
    },
    cv: () => openUrl(CV_URL, 'cv.pdf'),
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
    plot: (args) => {
      const name = (args[0] || '').replace(/\.fig$/, '').replace(/^.*\//, '');
      if (name === 'et' || name === 'ensemble') plot(name);
      else {
        err('plot: ' + (args[0] ? 'unknown figure ' + args[0] : 'which figure?'));
        dim(['available: ', { cmd: 'plot et' }, '  ', { cmd: 'plot ensemble' }]);
      }
    },
    ncdump: (args) => {
      const file = args.filter((a) => !a.startsWith('-'))[0];
      if (!file) return err('usage: ncdump -h ben.nc');
      if (resolve(file) !== '~/ben.nc') return err('ncdump: ' + file + ': not a NetCDF file');
      ncdump();
    },
    qsub,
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

  // A figure is taller than the window: after it draws, scroll so its top
  // is in view instead of jumping to the bottom of the output.
  let scrollTarget = null;
  function plot(name) {
    const fig = name === 'et' ? window.Figures.et() : window.Figures.ensemble();
    block(fig);
    scrollTarget = fig;
  }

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
    const target = scrollTarget;
    scrollTarget = null;
    const settle = () => {
      if (!target) return scrollToEnd();
      // Show the command line that produced the figure, then the figure.
      const prev = target.previousElementSibling || target;
      body.scrollTop += prev.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    };
    settle();
    // Figures draw once they can measure their width; settle again after.
    requestAnimationFrame(() => requestAnimationFrame(settle));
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
      if (tokens[0] === 'plot') options = ['et', 'ensemble'].filter((f) => f.startsWith(last));
      else if (tokens[0] === 'theme') options = ['auto', 'light', 'dark'].filter((f) => f.startsWith(last));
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
  // or interacting with a figure).
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  body.addEventListener('click', (e) => {
    if (e.target.closest('a, button, input, select, summary, .fig')) return;
    if (String(window.getSelection())) return;
    input.focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------
  ['help', 'about', 'research', 'figures', 'cv', 'contact'].forEach((c) => {
    const b = h('button', 'chip', c);
    b.type = 'button';
    b.dataset.cmd = c;
    chips.append(b);
  });

  renderPrompt(promptEl, cwd);
  line(['Ben Buchovecky · PhD student · Atmospheric and Climate Science · University of Washington'], 'prompt-user');
  dim('Last login: ' + new Date().toDateString() + ' on ttys000');
  blank();
  line(['Type ', { cmd: 'help' }, ' to see what you can do here, or start with ', { cmd: 'about' }, ', ', { cmd: 'research' }, ' or ', { cmd: 'figures' }, '.']);
  line(['Prefer clicking around? The ', link('/', 'plain site'), ' has the same content.']);

  if (finePointer) input.focus({ preventScroll: true });
})();
