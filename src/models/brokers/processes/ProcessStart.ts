// What a process is started with, as primitives: which program, which arguments, where, and with
// which environment. Left out, the working directory and the environment are the caller's own.
export interface ProcessStart {
  readonly executablePath: string;
  readonly arguments: readonly string[];
  readonly workingDirectory?: string;
  readonly environment?: Readonly<Record<string, string>>;
}
