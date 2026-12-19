import type { ProcessHandle } from "../../models/brokers/processes/ProcessHandle.js";
import type { ProcessStart } from "../../models/brokers/processes/ProcessStart.js";

// Child processes, as primitives. A broker starts a program and hands back its pipes; what the
// program says and what to do about it belongs above this line.
export interface ProcessBroker {
  startProcess(processStart: ProcessStart): Promise<ProcessHandle>;
}
