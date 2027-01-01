// @ottili/foundation-auth — subpath "./client/i18n/provider"
//
// The auth client's i18n runtime, threaded through a React context so every component in
// `./components` can look up a translated label without reaching for a global.
//
// It is built on `@ottili/foundation-core/i18n`'s `createTranslator` (pure, SSR-safe, no
// side effects) and the catalogues in `./locales` (German first, English second, identical
// keys).
//
// This file imports nothing that touches the browser at module load: it is pure functions
// and a context object.

import { createContext, useContext, createElement, type ReactNode } from 'react';
import { createTranslator, type MessageCatalogue, type Localization } from '@ottili/foundation-core/i18n';
import {
  AUTH_CATALOGUES,
  assertCatalogueParity,
  type AuthI18nKey,
  type AuthLocale,
} from './keys.js';

export const MODULE_ID = 'ottili.foundation.auth/client/i18n/provider' as const;

export type { AuthLocale, AuthI18nKey };

/**
 * The auth catalogue, German first. Consumers layer their own product strings on top.
 *
 * A flat product catalogue overrides both locales. A product that needs per-locale copy
 * passes its own catalogues to `createAuthI18n` instead.
 */
export function buildAuthCatalogue(product: MessageCatalogue = {}): Record<AuthLocale, MessageCatalogue> {
  return {
    de: { ...AUTH_CATALOGUES.de, ...product },
    en: { ...AUTH_CATALOGUES.en, ...product },
  };
}

export interface AuthI18nValue {
  readonly locale: AuthLocale;
  readonly localization: Localization;
  readonly t: (key: string, values?: Readonly<Record<string, string | number>>) => string;
}

/**
 * The translator of the fallback runtime.
 *
 * `createTranslator` takes `(key, options)` and the runtime's `t` takes `(key, values)`,
 * so the values are handed over as `{ values }`. Getting this wrong leaves the placeholder
 * in the text — a raw `{count}` in the UI — which is exactly what the fallback must never
 * do.
 */
const fallbackTranslator = createTranslator(AUTH_CATALOGUES.de);

const FALLBACK: AuthI18nValue = {
  locale: 'de',
  localization: { locale: 'de', timezone: 'Europe/Berlin', currency: 'EUR' },
  t: (key, values) => fallbackTranslator(key, values === undefined ? undefined : { values }),
};

export const AuthI18nContext = createContext<AuthI18nValue>(FALLBACK);

/** Read the auth client's i18n runtime from context. Throws nothing — it falls back. */
export function useAuthI18n(): AuthI18nValue {
  return useContext(AuthI18nContext);
}

export interface AuthI18nProviderProps {
  readonly value: AuthI18nValue;
  readonly children?: ReactNode;
}

/** Provider for the auth client's i18n runtime. */
export function AuthI18nProvider(props: AuthI18nProviderProps) {
  return createElement(AuthI18nContext.Provider, { value: props.value }, props.children);
}

/**
 * Build an auth i18n runtime from a product catalogue and a locale.
 *
 * Fail-closed: the catalogues are checked for parity before the runtime is handed out, so
 * a missing message is a construction error and never a raw key in the UI.
 */
export function createAuthI18n(options: {
  readonly locale?: AuthLocale;
  readonly catalogues?: Readonly<Record<AuthLocale, MessageCatalogue>>;
  readonly localization?: Partial<Localization>;
} = {}): AuthI18nValue {
  assertCatalogueParity();
  const catalogues = options.catalogues ?? buildAuthCatalogue();
  const locale: AuthLocale = options.locale ?? 'de';
  const translator = createTranslator(catalogues[locale]);
  return {
    locale,
    localization: {
      locale: options.localization?.locale ?? locale,
      timezone: options.localization?.timezone ?? 'Europe/Berlin',
      currency: options.localization?.currency ?? 'EUR',
    },
    t: (key, values) => translator(key, values === undefined ? undefined : { values }),
  };
}
