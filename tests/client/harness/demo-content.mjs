// truth:allow-german-file — the demo content of the harness.
//
// This text is the *application's* content, not the auth client's. The auth client's
// catalogue owns the strings the client itself renders, and the invoice text stands in
// for what a product renders around the auth surfaces — a real deployment supplies its
// own. The demo therefore speaks the product's first language, German, and the money is
// written the way a German product writes it.
//
// Everything the auth client itself says comes from the shipped catalogue, not from
// this file.

/** The content the shell renders around the auth surfaces. */
export const DEMO_CONTENT = {
  /** The application content of a live session. */
  application: 'Der Rechnungsbeleg INV-2026-0815 ist bereit zur Freigabe.',
  /** The operation the step-up defends. */
  operation: 'Freigabe der Rechnung INV-2026-0815 über 1.250,00 EUR',
};
