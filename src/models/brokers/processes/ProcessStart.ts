// What a process is started with. Primitives only: which program, which arguments, where, with
// which environment, and where its standard error goes (a file path, or nowhere).
export interface ProcessStart {
  readonly executablePath: string;
  readonly arguments: readonly string[];
  readonly workingDirectory?: string;
  readonly environment?: Readonly<Record<string, string>>;
  readonly standardErrorPath?: string;
}
