# Changelog

## 0.1.0

First release.

- `StrataEngine.start` starts a Strata engine (`<engine> --serve ...`), waits for `READY` with a
  sliding readiness window, and reports the engine's context size, capabilities and INFO facts.
- `generate` streams token ids as the engine writes them and settles the engine's `DONE`
  outcome. An abort signal or breaking out of the loop sends `STOP` and reads the engine to the
  end of the request. Requests run one at a time.
- `close` ends the engine with `STOP` and `QUIT`, then terminate, then kill.
- `verifyEngineArtifact` checks a downloaded engine archive against the release's
  `SHA256SUMS.txt` or a digest the host keeps.
- Written against Strata v0.2.34 (commit dcfc26a).
