// Render the demo harness page.
//
// The page is generated: the cards hold the markup of the real components and the facts
// hold the values the real client modules computed. The generator is the only place that
// writes `src/client/tests/harness/index.html`; the page template next to it is the
// hand-written shell.
//
// Run it from the repository root:
//
//     node packages/foundation-auth/tests/client/harness/render-harness.mjs
//
// It needs the built package (`dist/`), because the harness renders the shipped code and
// not the sources.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderToStaticMarkup } from 'react-dom/server';

import { buildHarnessData, NOW_ISO, OPERATION } from './data.mjs';
import { HARNESS_CASES } from './matrix.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const harnessDir = join(here, '..', '..', '..', 'src', 'client', 'tests', 'harness');
const templatePath = join(harnessDir, 'page.html');
const pagePath = join(harnessDir, 'index.html');

/** Escape a value for HTML. */
function escape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** The id of a card: the anchor of its heading. */
function cardId(entry) {
  return `card-${entry.component}-${entry.state}`;
}

/** One card: the state, the note and the markup of the component. */
function renderCard(entry, data) {
  const id = cardId(entry);
  const markup = renderToStaticMarkup(entry.render(data));
  return [
    `<section class="ottili-harness__card" data-component="${escape(entry.component)}"`,
    ` data-state="${escape(entry.state)}" tabindex="-1" aria-labelledby="${id}">`,
    `<h2 id="${id}" lang="en">${escape(entry.component)} · ${escape(entry.state)} — ${escape(entry.title)}</h2>`,
    `<span class="ottili-harness__state" lang="en">${escape(entry.state)}</span>`,
    `<p class="ottili-harness__hint" lang="en">${escape(entry.note)}</p>`,
    `<div class="ottili-harness__demo">${markup}</div>`,
    '</section>',
  ].join('');
}

/** The facts: the values the client computed, as a definition list. */
function renderFacts(data) {
  const attrs = data.refreshBinding.attrs;
  const cookie = [
    `${attrs.httpOnly ? 'HttpOnly' : ''}`,
    `${attrs.secure ? 'Secure' : ''}`,
    `SameSite=${attrs.sameSite}`,
    `Path=${attrs.path}`,
  ]
    .filter((part) => part !== '')
    .join('; ');
  const facts = [
    ['Authorization URL', data.authorization.authorizeUrl],
    ['PKCE challenge (S256)', data.authorization.request.challenge],
    ['PKCE state', data.authorization.request.state],
    ['CSRF token', data.csrf.token],
    [
      'CSRF check',
      data.csrfCheck.ok ? 'accepted: cookie and header match' : `refused: ${data.csrfCheck.reason}`,
    ],
    ['Refresh cookie', `${data.refreshBinding.name}; ${cookie}`],
    ['Step-up URL', data.stepUp.stepUpUrl],
    ['Step-up binding digest', data.stepUp.challenge.bindingDigest],
    ['Step-up expires at', data.stepUp.challenge.expiresAt],
    ['Company switch target', data.companyPlan.navigateTo],
    [
      'Idle warning',
      `${data.idle.visible ? 'visible' : 'hidden'}; ${data.idle.secondsRemaining ?? 0} s left`,
    ],
    ['Policy 401', JSON.stringify(data.policy.unauthorized)],
    ['Policy 403', JSON.stringify(data.policy.forbidden)],
    ['Policy 503', JSON.stringify(data.policy.unavailable)],
    ['Cross-tab notice', JSON.stringify(data.logoutNotice)],
    ['Realm (input)', data.config.issuer],
  ];
  return facts
    .map(
      ([label, value]) =>
        `<div class="ottili-harness__fact"><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`,
    )
    .join('\n          ');
}

/** Build the page. */
export async function renderHarness() {
  const data = await buildHarnessData();
  const template = readFileSync(templatePath, 'utf8');
  const states = HARNESS_CASES.map((entry) => renderCard(entry, data)).join('\n          ');
  const facts = renderFacts(data);
  const page = template
    .replace('<!-- ottili:harness-facts -->', facts)
    .replace('<!-- ottili:harness-states -->', states);
  return { page, data, cases: HARNESS_CASES.length };
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const { page, cases } = await renderHarness();
  writeFileSync(pagePath, page, 'utf8');
  console.log(`ok   ${pagePath} (${cases} surfaces, generated at ${NOW_ISO})`);
  console.log(`     operation: ${OPERATION.operationId}`);
}
