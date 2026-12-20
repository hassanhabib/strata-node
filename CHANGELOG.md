# Changelog

## 0.1.2

- Published as `@hassanhabib/strata-node`, beside `@hassanhabib/ds4-node`. The bare `strata-node`
  0.1.1 is deprecated in its favour. No code change.

## 0.1.1

- Names the repository in package.json so npm's provenance check accepts the release. No code change.

## 0.1.0

First release.

- `StrataClient.engines.startEngine` starts a Strata engine (`<engine> --serve ...`), waits for
  `READY` with a sliding readiness window and a ceiling, and reports the engine's context size,
  capabilities, INFO facts and process id.
- `generate` yields token ids as the engine writes them and returns the engine's `DONE` outcome.
  An abort signal, or leaving the generation early, sends `STOP` and reads the engine to the end
  of the request. Requests run one at a time. `generateAll` returns them all at once.
- `quitEngine` ends the engine with `STOP` and `QUIT`, then terminate, then kill.
- `StrataClient.artifacts.verifyArtifact` checks a downloaded engine archive against the
  release's `SHA256SUMS.txt` or a digest the host keeps.
- Written against Strata v0.2.34 (commit dcfc26a).
