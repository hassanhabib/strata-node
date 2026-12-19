// What a started engine reported: its context size (READY <context>), the capabilities it named
// on that line (stop, hold, holdb, ...), the INFO key=value facts it printed before it, and its
// process id.
export interface EngineReady {
  readonly maxContext: number;
  readonly capabilities: readonly string[];
  readonly information: Readonly<Record<string, string>>;
  readonly processId: number | undefined;
}
