// How an engine is started. `arguments` are the engine's own, the ones after `--serve` (for
// example `--native <pack> --max-context 32768`); `--serve` is added for it. Standard error is
// dropped unless an error log path is given. The readiness window is how long a start may go
// without a sign of life (any line moves it) and the ceiling caps the whole start: a big model on
// a slow disk can take many minutes, so both are the host's to set for the model it starts. Left
// out, the upstream server's own defaults apply.
export interface EngineStart {
  readonly executablePath: string;
  readonly arguments: readonly string[];
  readonly workingDirectory?: string;
  readonly environment?: Readonly<Record<string, string>>;
  readonly errorLogPath?: string;
  readonly readinessWindowMilliseconds?: number;
  readonly readinessCeilingMilliseconds?: number;
}

export const DEFAULT_READINESS_WINDOW_MILLISECONDS = 900_000;
export const DEFAULT_READINESS_CEILING_MILLISECONDS = 7_200_000;
