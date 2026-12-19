import type { ProcessStart } from "../../models/brokers/processes/ProcessStart.js";

// One child process, as primitives: start it, write to its input, read its output a line at a
// time, signal it and wait for it to exit. What a line means and when to give up are above it.
export interface ProcessBroker {
  startProcess(processStart: ProcessStart): Promise<void>;
  startProcessWithErrorLog(processStart: ProcessStart, errorLogPath: string): Promise<void>;
  writeProcessText(text: string): Promise<void>;
  endProcessInput(): Promise<void>;
  readProcessLine(): Promise<IteratorResult<string, undefined>>;
  signalProcess(signal: NodeJS.Signals): Promise<boolean>;
  waitForProcessExit(): Promise<number | null>;
  selectProcessId(): number | undefined;
}
