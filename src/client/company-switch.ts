// @ottili/foundation-auth — subpath "./client/company-switch"
//
// Company switch.
//
// The company scope travels in the path (`/c/{slug}`), never in a cookie or a header, and never
// in a request body — that is the one place a tenant could otherwise supply another tenant's
// id (Foundation `navigation.ts`'s `companyScopedHref`/`parseCompanyRoute`). Switching companies
// therefore means navigating to the new slug's path, and it invalidates every company-scoped
// cache, stream and in-flight work by bumping the scope epoch.
//
// A switch is not an authentication event: it does not change the session generation, so a
// refresh that was in flight when the switch happened is still valid for the session it was
// issued against. What changes is the *scope*, and anything scoped to the old company is now
// stale and must be re-read.

import type { BrowserPort, AuthClientConfig } from './types.js';
import { STORAGE_KEYS } from './secure-storage.js';

export const MODULE_ID = 'ottili.foundation.auth/client/company-switch' as const;

export interface CompanySwitchRequest {
  readonly slug: string;
  readonly returnTo: string;
}

export interface CompanySwitchPlan {
  readonly navigateTo: string;
  readonly newScope: string;
  readonly invalidateKeys: readonly string[];
}

/**
 * Plan a company switch. Pure: it does not touch the browser, so it can be tested without one.
 */
export function planCompanySwitch(
  config: AuthClientConfig,
  request: CompanySwitchRequest,
): CompanySwitchPlan {
  if (typeof request.slug !== 'string' || request.slug.length === 0) {
    throw new RangeError('a company slug is required');
  }
  if (!/^[a-z0-9][a-z0-9-]*$/u.test(request.slug)) {
    throw new RangeError(`an invalid company slug was refused: ${request.slug}`);
  }
  return {
    navigateTo: `/c/${request.slug}${request.returnTo === '/' ? '' : request.returnTo}`,
    newScope: request.slug,
    invalidateKeys: [
      STORAGE_KEYS.companyScope,
      STORAGE_KEYS.pkceState,
      STORAGE_KEYS.pkceVerifier,
      STORAGE_KEYS.pkceReturnTo,
      STORAGE_KEYS.pkceChallenge,
      STORAGE_KEYS.pkceExpiresAt,
    ],
  };
}

/** Execute the switch: clear the company-scoped cache and navigate. */
export function switchCompany(port: BrowserPort, plan: CompanySwitchPlan): void {
  for (const key of plan.invalidateKeys) {
    port.storage.local.remove(key);
    port.storage.session.remove(key);
  }
  port.storage.local.set(STORAGE_KEYS.companyScope, plan.newScope);
  port.navigate(plan.navigateTo);
}
