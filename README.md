# @ottili/foundation-auth

Ottili Foundation v2 package, stage **D0**.

Runtime support (declared): `B / N / S / T` (B/N/S/T).
Runtime support proven by the D0 packed-consumer harness: `N, S`.

Public subpaths: `./session`, `./pkce`, `./navigation`.

D0 contains no domain logic and no service behavior. It fixes the package identity,
export surface and dependency edges so consumers can be tested against real artifacts.
