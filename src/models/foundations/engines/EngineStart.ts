// How an engine is started. `arguments` are the engine's own, the ones after `--serve` (for example
// `--native <pack> --max-context 32768`). The readiness window is how long a start may go without a
// sign of life; any line the engine prints moves it. The ceiling caps the whole start. A big model
// on a slow disk can take many minutes to come up, so both are the host's to set for the model it
// starts; left out, the upstream server's own defaults apply (15 minutes without a sign, 2 hours
// in all).
export interface EngineStart {
  readonly executablePath: string;
  readonly arguments: readonly string[];
  readonly workingDirectory?: string;
  readonly environment?: Readonly<Record<string, string>>;
  readonly standardErrorPath?: string;
  readonly readinessWindowMilliseconds?: number;
  readonly readinessCeilingMilliseconds?: number;
}

export const DEFAULT_READINESS_WINDOW_MILLISECONDS = 900_000;
export const DEFAULT_READINESS_CEILING_MILLISECONDS = 7_200_000;
