import type { ProcessLine } from "./ProcessLine.js";

// A running process, as primitives. Nothing here decides what a line means or when to give up.
export interface ProcessHandle {
  readonly processId: number | undefined;

  writeLine(text: string): Promise<void>;

  // Reads the next line of standard output, waiting at most `timeoutMilliseconds`.
  readLine(timeoutMilliseconds: number): Promise<ProcessLine>;

  // Closes standard input. Some engines only see a QUIT once their input reaches end of file.
  closeInput(): Promise<void>;

  terminate(): Promise<void>;

  kill(): Promise<void>;

  // True when the process exited within the wait.
  waitForExit(timeoutMilliseconds: number): Promise<boolean>;

  isRunning(): boolean;
}
