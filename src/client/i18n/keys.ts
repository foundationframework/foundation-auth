// @ottili/foundation-auth — subpath "./client/i18n/keys"
//
// The auth client's message catalogue.
//
// German first, English second: `./locales/de.json` carries the German copy and
// `./locales/en.json` the English one. Both carry **identical keys** — the key set is the
// contract, the copy is the content. `assertCatalogueParity` fails closed when the two
// catalogues and the key list drift apart.
//
// The message *identifiers* live here, because an identifier is API: a component asks for
// `auth.idle.remaining.one` and the type system knows the key exists. The German and
// English *copy* lives in the catalogue files, because copy is content and translators
// edit it. Nothing in this subpath renders a hard-coded string.
//
// SSR-safe: this file is pure data. It imports the catalogue files as JSON modules and
// touches nothing at import time.

import deCatalogue from './locales/de.json' with { type: 'json' };
import enCatalogue from './locales/en.json' with { type: 'json' };

export const MODULE_ID = 'ottili.foundation.auth/client/i18n/keys' as const;

export type AuthLocale = 'de' | 'en';

/**
 * Every message key the auth client owns.
 *
 * A key that is not in this list is not a key of this client, and a key in this list that
 * the catalogues do not carry is a build defect — `assertCatalogueParity` refuses it.
 */
export const AUTH_I18N_KEYS = [
  'auth.sign_in.title',
  'auth.sign_in.description',
  'auth.sign_in.button',
  'auth.sign_in.error',
  'auth.step_up.title',
  'auth.step_up.description',
  'auth.step_up.button',
  'auth.step_up.cancel',
  'auth.step_up.remaining.one',
  'auth.step_up.remaining.other',
  'auth.company_switch.title',
  'auth.company_switch.description',
  'auth.company_switch.label',
  'auth.company_switch.button',
  'auth.company_switch.not_found',
  'auth.idle.title',
  'auth.idle.description',
  'auth.idle.stay',
  'auth.idle.remaining.one',
  'auth.idle.remaining.other',
  'auth.cross_tab.title',
  'auth.cross_tab.description',
  'auth.error.forbidden',
  'auth.error.unauthorized',
  'auth.error.dependency',
  'auth.error.network',
  'auth.error.retry',
  'auth.error.close',
  'auth.refresh.updating',
  'auth.refresh.failed',
  'auth.state.loading',
  'auth.state.empty',
  'auth.state.error',
] as const;

export type AuthI18nKey = (typeof AUTH_I18N_KEYS)[number];

/** The counted messages. Each has a singular and a plural form. */
export type CountedMessageBase = 'auth.idle.remaining' | 'auth.step_up.remaining';

/** The German and the English catalogue, frozen and keyed identically. */
export const AUTH_CATALOGUES: Readonly<Record<AuthLocale, Readonly<Record<string, string>>>> =
  Object.freeze({
    de: Object.freeze({ ...deCatalogue }),
    en: Object.freeze({ ...enCatalogue }),
  });

/** The catalogue of one locale. */
export function authCatalogue(locale: AuthLocale): Readonly<Record<string, string>> {
  return AUTH_CATALOGUES[locale];
}

/**
 * The key of a counted message.
 *
 * The runtime interpolates `{count}` and nothing else — no expressions, no plural
 * directives (Foundation `i18n.ts`) — so the form is chosen by the caller. German and
 * English both have exactly two cardinal forms for these messages, so `one` and `other`
 * are the whole rule.
 */
export function countedKey(base: CountedMessageBase, count: number): AuthI18nKey {
  return (count === 1 ? `${base}.one` : `${base}.other`) as AuthI18nKey;
}

/** The keys the catalogues and the key list disagree about, sorted. */
export function catalogueKeyDrift(): readonly string[] {
  const declared = new Set<string>(AUTH_I18N_KEYS);
  const german = Object.keys(AUTH_CATALOGUES.de);
  const english = Object.keys(AUTH_CATALOGUES.en);
  const drift = new Set<string>();
  for (const key of [...german, ...english]) {
    if (!declared.has(key)) drift.add(`undeclared:${key}`);
  }
  for (const key of AUTH_I18N_KEYS) {
    if (!(key in AUTH_CATALOGUES.de)) drift.add(`missing:de:${key}`);
    if (!(key in AUTH_CATALOGUES.en)) drift.add(`missing:en:${key}`);
  }
  return [...drift].sort();
}

/**
 * Fail closed when the catalogues and the key list disagree.
 *
 * A missing key renders as the raw key in the UI, which is the one thing this client must
 * never do, so the drift is refused at construction rather than shown to a user.
 */
export function assertCatalogueParity(): void {
  const drift = catalogueKeyDrift();
  if (drift.length > 0) {
    throw new RangeError(`the auth catalogues are out of parity: ${drift.join(', ')}`);
  }
}
