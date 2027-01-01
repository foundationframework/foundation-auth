// @ottili/foundation-auth — subpath "./client"
//
// The browser auth client. One barrel, so a consumer pulls in the whole client through a
// single named import and every subpath is tree-shakeable on its own.
//
// SSR-safe: this file re-exports only. Nothing here touches `window`, `document` or a global
// at import time — the browser is reached through the injected `BrowserPort`, which a test
// supplies from memory.

export {
  type BrowserPort,
  type AuthClientConfig,
  type CookiePort,
  type CookieAttrs,
  type StoragePort,
  type NamespaceStorage,
  type ClockPort,
  type FetchPort,
  type FetchResponse,
  type RandomPort,
  type DigestPort,
  type NavigatePort,
  type ReturnToAllowlist,
  type PostLogoutAllowlist,
} from './types.js';

export {
  MODULE_ID as typesModuleId,
  readAuthClientConfig,
  DEFAULT_REFRESH_COOKIE_NAME,
  DEFAULT_CSRF_COOKIE_NAME,
  DEFAULT_CSRF_HEADER_NAME,
  DEFAULT_HANDOFF_PARAM,
  DEFAULT_HANDOFF_TTL_MS,
  DEFAULT_CLOCK_SKEW_SECONDS,
  DEFAULT_AUTHORIZATION_REQUEST_TTL_MS,
} from './config.js';

export {
  MODULE_ID as storageModuleId,
  STORAGE_KEYS,
  type StorageKey,
  NamespacedStorage,
  MemoryStorage,
  createBrowserStoragePort,
  createMemoryStoragePort,
} from './secure-storage.js';

export {
  MODULE_ID as csrfModuleId,
  type CsrfState,
  type CsrfCheck,
  mintCsrfToken,
  setCsrfCookie,
  checkCsrf,
} from './csrf.js';

export {
  MODULE_ID as refreshCookieModuleId,
  type RefreshCookieBinding,
  bindRefreshCookie,
  readRefreshCookie,
  rotateRefreshCookie,
  clearRefreshCookie,
} from './refresh-cookie.js';

export {
  MODULE_ID as oidcModuleId,
  type BeginResult,
  type BeginFailure,
  beginAuthorizationFlow,
  persistPkceRequest,
  readPkceRequest,
  verifyCallbackResult,
  appendHandoff,
} from './oidc-redirect.js';

export {
  MODULE_ID as stepUpModuleId,
  type StepUpChallenge,
  type StepUpBeginResult,
  type StepUpBeginFailure,
  type StepUpSatisfyResult,
  type StepUpSatisfyFailure,
  beginStepUp,
  persistStepUpChallenge,
  readStepUpChallenge,
  consumeStepUpChallenge,
  satisfyStepUp,
} from './step-up.js';

export {
  MODULE_ID as companySwitchModuleId,
  type CompanySwitchRequest,
  type CompanySwitchPlan,
  planCompanySwitch,
  switchCompany,
} from './company-switch.js';

export {
  MODULE_ID as policyModuleId,
  type PolicyAction,
  type PolicyContext,
  classifyPolicyResponse,
} from './policy-handler.js';

export {
  MODULE_ID as idleModuleId,
  type IdleWarningState,
  idleWarningState,
} from './idle-warning.js';

export {
  MODULE_ID as crossTabModuleId,
  type CrossTabLogoutNotice,
  publishLogout,
  readLogoutNotice,
  applyCrossTabLogout,
  crossTabTerminatedSession,
} from './cross-tab-logout.js';

export {
  MODULE_ID as refreshModuleId,
  type RefreshOutcome,
  type RefreshRequest,
  shouldRefresh,
  buildRefreshRequest,
  applyRefreshResponse,
  nextRefreshDelay,
} from './refresh.js';

export {
  MODULE_ID as contractModuleId,
  type AuthShellProps,
  type AuthShellStatus,
  type AuthButtonProps,
  type AuthButtonVariant,
  type AuthHeadingProps,
  type StepUpModalProps,
  type StepUpModalState,
  type IdleWarningProps,
  type CrossTabBannerProps,
  type PolicyErrorProps,
  type PolicyErrorKind,
  type CompanySwitcherProps,
  type CompanySwitcherState,
  type CompanySummary,
  type KeyboardEntry,
  type ComponentContract,
  AUTH_DESIGN_TOKENS,
  COMPONENT_CONTRACTS,
  COMPONENT_IDS,
  componentContract,
} from './contract.js';

export {
  MODULE_ID as keysModuleId,
  type AuthI18nKey,
  type AuthLocale,
  type CountedMessageBase,
  AUTH_I18N_KEYS,
  AUTH_CATALOGUES,
  authCatalogue,
  countedKey,
  catalogueKeyDrift,
  assertCatalogueParity,
} from './i18n/keys.js';

export {
  MODULE_ID as providerModuleId,
  type AuthI18nValue,
  type AuthI18nProviderProps,
  buildAuthCatalogue,
  createAuthI18n,
  AuthI18nContext,
  AuthI18nProvider,
  useAuthI18n,
} from './i18n/provider.js';

export { AuthShell } from './components/AuthShell.js';
export { AuthButton } from './components/Button.js';
export { AuthHeading } from './components/Heading.js';
export { StepUpModal } from './components/StepUpModal.js';
export { IdleWarning } from './components/IdleWarning.js';
export { CrossTabBanner } from './components/CrossTabBanner.js';
export { PolicyError } from './components/PolicyError.js';
export { CompanySwitcher } from './components/CompanySwitcher.js';
