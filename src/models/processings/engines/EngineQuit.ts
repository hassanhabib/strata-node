// How long a quit waits at each step: the engine frees its own memory after QUIT (unpinning tens
// of gigabytes can take a while), then it is asked to terminate, then killed. Left out, the
// upstream server's waits apply.
export interface EngineQuit {
  readonly quitWaitMilliseconds?: number;
  readonly terminateWaitMilliseconds?: number;
  readonly killWaitMilliseconds?: number;
}

export const DEFAULT_QUIT_WAIT_MILLISECONDS = 20_000;
export const DEFAULT_TERMINATE_WAIT_MILLISECONDS = 5_000;
export const DEFAULT_KILL_WAIT_MILLISECONDS = 20_000;
