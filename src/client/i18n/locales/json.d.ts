// @ottili/foundation-auth — subpath "./client/i18n/locales/json"
//
// Ambient declaration for the catalogue files in this directory.
//
// The package tsconfig does not enable `resolveJsonModule` (that flag is the package
// manifest's business, not this subpath's), so the JSON catalogues are typed here. The
// catalogue files are the translator-facing source of truth and are copied into `dist/` by
// the package build as assets.
//
// A catalogue is a flat map of message key to message. Nothing else.

declare module '*.json' {
  const catalogue: Readonly<Record<string, string>>;
  export default catalogue;
}
