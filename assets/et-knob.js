// "Turn the ET knob": an interactive figure for the Research page, and the
// numbers behind the terminal's ./et_experiment.sh.
//
// Land-mean responses come from the CESM2 PI ensemble in Buchovecky et al.
// (2026), J. Climate, doi:10.1175/JCLI-D-25-0739.1. Each slope is the change
// per degree of land-mean near-surface warming, as printed on the figures.
(() => {
  const SLOPES = {
    et: -0.091,          // mm/day per K, Fig. 1a
    convergence: 0.065,  // mm/day per K, Fig. 3a (precipitation minus ET)
    humidity: -2.237,    // % relative humidity per K, Fig. 3b
  };
  // Precipitation is ET + convergence: -0.091 + 0.065 = -0.026, as in Fig. 1d.
  const DAYS = 365;
  const RANGE = 33;      // mm/yr; about +/-1 K, the span of the CESM2 fit lines

  // Response to a change in land ET, in mm/yr.
  function respond(et) {
    const warming = et / DAYS / SLOPES.et;
    const convergence = warming * SLOPES.convergence * DAYS;
    return {
      et,
      warming,
      convergence,
      precipitation: et + convergence,
      humidity: warming * SLOPES.humidity,
    };
  }

  // Signed number with a real minus sign; "0" when it rounds to zero.
  function signed(value, digits = 0) {
    const abs = Math.abs(value).toFixed(digits);
    if (Number(abs) === 0) return '0';
    return (value < 0 ? '−' : '+') + abs;
  }

  function describe(r) {
    if (!r.et) return 'This is the default climate. Move the slider to change how much water the land returns to the air.';
    const less = r.et < 0;
    const deg = Math.abs(r.warming).toFixed(1);
    const temp = deg === '0.0' ? 'barely ' + (less ? 'warms' : 'cools') : (less ? 'warms' : 'cools') + ' by ' + deg + ' °C';
    const mm = Math.abs(r.precipitation).toFixed(0);
    const rain = (mm === '0' ? 'slightly ' : mm + ' mm/yr ') + (less ? 'less' : 'more') + ' precipitation';
    return 'With ' + (less ? 'less' : 'more') + ' ET, the land ' + temp + ' and gets ' + rain +
      ', even though ' + (less ? 'more' : 'less') + ' moisture flows in from the ocean.';
  }

  const FLUXES = [
    ['et', 'ET'],
    ['convergence', 'Moisture from ocean'],
    ['precipitation', 'Precipitation'],
  ];

  const marker = (key) =>
    '<marker id="etk-head-' + key + '" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto">' +
    '<path class="etk-fill-' + key + '" d="M0 0 L10 5 L0 10 z"/></marker>';
  const arrow = (key, d) =>
    '<path class="etk-arrow etk-stroke-' + key + '" d="' + d + '" marker-end="url(#etk-head-' + key + ')"/>';
  const tree = (x, s) =>
    '<g transform="translate(' + x + ' 214) scale(' + s + ')"><path class="etk-trunk" d="M0 0 V-20"/><ellipse class="etk-leaf" cx="0" cy="-34" rx="13" ry="20"/></g>';

  const SCENE =
    '<svg class="etk-scene" viewBox="0 -16 640 286" aria-hidden="true" focusable="false">' +
      '<defs>' + FLUXES.map(([k]) => marker(k)).join('') +
        '<linearGradient id="etk-fade"><stop offset="0.6" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' +
        '<mask id="etk-mask"><rect y="-16" width="410" height="286" fill="url(#etk-fade)"/></mask>' +
      '</defs>' +
      '<g mask="url(#etk-mask)"><rect class="etk-warm" y="-16" width="410" height="286"/><rect class="etk-cool" y="-16" width="410" height="286"/></g>' +
      '<path class="etk-sea" d="M392 270 L408 224 H640 V270 z"/>' +
      '<path class="etk-land" d="M0 270 V214 H372 Q396 214 408 224 L392 270 z"/>' +
      tree(222, 1) + tree(252, 0.75) + tree(340, 0.85) + tree(368, 1.05) +
      '<path class="etk-cloud" d="M62 88 a20 20 0 0 1 2 -40 a30 30 0 0 1 56 -8 a24 24 0 0 1 40 14 a17 17 0 0 1 6 34 z"/>' +
      ['M78 102 V176', 'M114 102 V176', 'M150 102 V176'].map((d) => arrow('precipitation', d)).join('') +
      ['M275 204 V106', 'M319 204 V106'].map((d) => arrow('et', d)).join('') +
      ['M612 92 H420', 'M612 124 H420', 'M612 156 H420'].map((d) => arrow('convergence', d)).join('') +
      '<text x="114" y="10">Precipitation</text>' +
      '<text x="297" y="68">ET</text>' +
      '<text x="506" y="62">Moisture from ocean</text>' +
      '<text class="etk-place" x="190" y="252">Land</text>' +
      '<text class="etk-place" x="520" y="257">Ocean</text>' +
    '</svg>';

  const row = ([key, label]) =>
    '<div class="etk-row"><dt><span class="etk-key etk-bg-' + key + '"></span>' + label + '</dt>' +
    '<dd><span class="etk-track" aria-hidden="true"><span class="etk-bar etk-bg-' + key + '" data-bar="' + key + '"></span></span>' +
    '<span class="etk-value"><span data-value="' + key + '"></span> mm/yr</span></dd></div>';

  const TEMPLATE =
    '<h3 class="etk-title">Turn the ET knob</h3>' +
    '<p class="etk-lede">Evapotranspiration (ET) is the water plants and soils return to the air. What happens over land when it changes?</p>' +
    SCENE +
    '<div class="etk-control">' +
      '<label for="etk-slider">Change in land ET</label>' +
      '<input id="etk-slider" type="range" min="-' + RANGE + '" max="' + RANGE + '" step="1" value="0">' +
      '<div class="etk-ends" aria-hidden="true"><span>Less ET</span><span>Default</span><span>More ET</span></div>' +
    '</div>' +
    '<p class="etk-summary" data-summary></p>' +
    '<dl class="etk-rows">' + FLUXES.map(row).join('') + '</dl>' +
    '<dl class="etk-stats">' +
      '<div><dt>Land temperature</dt><dd><span data-value="warming"></span> °C</dd></div>' +
      '<div><dt>Relative humidity</dt><dd><span data-value="humidity"></span>%</dd></div>' +
    '</dl>' +
    '<figcaption class="etk-note">Changes in the land average relative to the default simulation, using the CESM2 ensemble’s best-fit lines in ' +
      '<a href="https://doi.org/10.1175/JCLI-D-25-0739.1" target="_blank" rel="noopener noreferrer">Buchovecky et al. (2026)</a>, Figs. 1 and 3. ' +
      'Individual simulations scatter around those lines. Arrow widths are exaggerated. ' +
      'When CO₂ causes the warming instead, land precipitation rises, by about 14 mm/yr per °C across CMIP6 models.</figcaption>';

  // Build the figure inside a new <figure> and return it.
  function create() {
    const fig = document.createElement('figure');
    fig.className = 'etk';
    fig.id = 'et-knob';
    fig.innerHTML = TEMPLATE;
    const slider = fig.querySelector('input');

    function update() {
      const r = respond(Number(slider.value));
      const text = describe(r);
      FLUXES.forEach(([key]) => {
        const share = r[key] / RANGE; // -1 to 1
        fig.style.setProperty('--w-' + key, (8 * (1 + 0.65 * share)).toFixed(2));
        const bar = fig.querySelector('[data-bar="' + key + '"]');
        bar.style.width = Math.abs(share) * 50 + '%';
        bar.classList.toggle('is-negative', share < 0);
        fig.querySelector('[data-value="' + key + '"]').textContent = signed(r[key]);
      });
      fig.querySelector('[data-value="warming"]').textContent = signed(r.warming, 1);
      fig.querySelector('[data-value="humidity"]').textContent = signed(r.humidity, 1);
      fig.style.setProperty('--warm', Math.max(0, r.warming).toFixed(3));
      fig.style.setProperty('--cool', Math.max(0, -r.warming).toFixed(3));
      fig.querySelector('[data-summary]').textContent = text;
      slider.setAttribute('aria-valuetext', signed(r.et) + ' mm per year. ' + text);
    }

    slider.addEventListener('input', update);
    update();
    return fig;
  }

  window.ETKnob = { RANGE, respond, describe, signed, create };
})();
