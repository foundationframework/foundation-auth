// The demo harness script.
//
// The page itself is generated: the cards hold the markup of the real components and the
// facts hold the values the real client modules computed. This script drives the chrome
// only — the theme, the density and the contrast mode, the two filters and the keyboard
// navigation between the cards.
//
// It fakes nothing: there is no identity provider in this page, no token and no session.
// The OIDC handoff is exercised by the client modules, not by a demo.

const ATTRIBUTES = {
  mode: 'data-ottili-mode',
  density: 'data-ottili-density',
  contrast: 'data-ottili-contrast',
};

const DEFAULTS = {
  mode: 'default',
  density: 'default',
  contrast: 'default',
  component: 'all',
  state: 'all',
};

const root = document.documentElement;
const grid = document.getElementById('grid');
const status = document.getElementById('status');
const controls = {
  mode: document.getElementById('mode'),
  density: document.getElementById('density'),
  contrast: document.getElementById('contrast'),
  component: document.getElementById('component'),
  state: document.getElementById('state'),
};
const reset = document.getElementById('reset');

/** The cards of the page, in document order. */
function cards() {
  return Array.from(grid.querySelectorAll('[data-component][data-state]'));
}

/** Apply a design-system attribute. `default` removes it: the design system then decides. */
function applyAttribute(name, value) {
  const attribute = ATTRIBUTES[name];
  if (value === 'default') root.removeAttribute(attribute);
  else root.setAttribute(attribute, value);
}

/** Fill a select with the values the page actually contains. */
function fillSelect(select, values, allLabel) {
  select.replaceChildren();
  const all = document.createElement('option');
  all.value = 'all';
  all.textContent = allLabel;
  select.append(all);
  for (const value of values) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.append(option);
  }
}

/** Show the cards that match both filters and report how many are visible. */
function applyFilters() {
  const component = controls.component.value;
  const state = controls.state.value;
  const all = cards();
  let visible = 0;
  for (const card of all) {
    const matches =
      (component === 'all' || card.dataset.component === component) &&
      (state === 'all' || card.dataset.state === state);
    card.hidden = !matches;
    if (matches) visible += 1;
  }
  status.textContent = `${visible} of ${all.length} surfaces`;
  return visible;
}

/** Move the focus to the next or the previous visible card. */
function moveFocus(delta) {
  const visible = cards().filter((card) => !card.hidden);
  if (visible.length === 0) return;
  const current = visible.findIndex((card) => card.contains(document.activeElement));
  const next = current === -1 ? 0 : (current + delta + visible.length) % visible.length;
  const target = visible[next];
  if (target) target.focus();
}

/** Wire the chrome. Called once, after the document is parsed. */
function init() {
  for (const [name, select] of Object.entries(controls)) {
    if (name === 'component' || name === 'state') continue;
    select.addEventListener('change', () => applyAttribute(name, select.value));
  }

  const all = cards();
  fillSelect(controls.component, [...new Set(all.map((card) => card.dataset.component))], 'all components');
  fillSelect(controls.state, [...new Set(all.map((card) => card.dataset.state))], 'all states');
  controls.component.addEventListener('change', applyFilters);
  controls.state.addEventListener('change', applyFilters);

  reset.addEventListener('click', () => {
    for (const [name, select] of Object.entries(controls)) {
      select.value = DEFAULTS[name];
      if (ATTRIBUTES[name]) applyAttribute(name, DEFAULTS[name]);
    }
    applyFilters();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(-1);
    }
  });

  applyFilters();
}

init();
