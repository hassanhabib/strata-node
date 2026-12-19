import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { openSync, closeSync } from "node:fs";
import { createInterface } from "node:readline";

import type { ProcessHandle } from "../../models/brokers/processes/ProcessHandle.js";
import type { ProcessLine } from "../../models/brokers/processes/ProcessLine.js";
import type { ProcessStart } from "../../models/brokers/processes/ProcessStart.js";
import type { ProcessBroker } from "./ProcessBroker.js";

// Child processes over node:child_process. Standard output is read line by line into a queue so
// a reader can wait for the next line with a timeout; standard error goes straight to a file.
export class NodeProcessBroker implements ProcessBroker {
  public async startProcess(processStart: ProcessStart): Promise<ProcessHandle> {
    const errorDescriptor =
      processStart.standardErrorPath === undefined ? undefined : openSync(processStart.standardErrorPath, "a");

    const child = spawn(processStart.executablePath, [...processStart.arguments], {
      cwd: processStart.workingDirectory,
      env: processStart.environment === undefined ? process.env : { ...processStart.environment },
      stdio: ["pipe", "pipe", errorDescriptor ?? "ignore"],
      windowsHide: true,
    }) as unknown as ChildProcessWithoutNullStreams;

    if (errorDescriptor !== undefined) {
      // The child holds its own copy of the descriptor.
      closeSync(errorDescriptor);
    }

    return await NodeProcessHandle.started(child);
  }
}

class NodeProcessHandle implements ProcessHandle {
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly lines: string[] = [];
  private readonly waiters: Array<(line: ProcessLine) => void> = [];
  private ended = false;
  private exitCode: number | null = null;
  private exited = false;
  private readonly exitWaiters: Array<() => void> = [];

  private constructor(child: ChildProcessWithoutNullStreams) {
    this.child = child;
  }

  public static started(child: ChildProcessWithoutNullStreams): Promise<NodeProcessHandle> {
    return new Promise((resolve, reject) => {
      const handle = new NodeProcessHandle(child);

      child.once("error", (error: Error) => {
        if (!handle.exited) {
          reject(error);
        }
      });

      child.once("spawn", () => {
        handle.listen();
        resolve(handle);
      });
    });
  }

  public get processId(): number | undefined {
    return this.child.pid;
  }

  public writeLine(text: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.child.stdin.write(`${text}\n`, "utf8", (error?: Error | null) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }

  public readLine(timeoutMilliseconds: number): Promise<ProcessLine> {
    const queued = this.lines.shift();

    if (queued !== undefined) {
      return Promise.resolve({ kind: "line", text: queued });
    }

    if (this.ended) {
      return Promise.resolve({ kind: "ended", exitCode: this.exitCode });
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(deliver);

        if (index >= 0) {
          this.waiters.splice(index, 1);
        }

        resolve({ kind: "timeout" });
      }, timeoutMilliseconds);

      const deliver = (line: ProcessLine): void => {
        clearTimeout(timer);
        resolve(line);
      };

      this.waiters.push(deliver);
    });
  }

  public closeInput(): Promise<void> {
    return new Promise((resolve) => {
      if (this.child.stdin.destroyed || this.child.stdin.writableEnded) {
        resolve();
        return;
      }

      this.child.stdin.end(() => resolve());
    });
  }

  public async terminate(): Promise<void> {
    if (!this.exited) {
      this.child.kill("SIGTERM");
    }
  }

  public async kill(): Promise<void> {
    if (!this.exited) {
      this.child.kill("SIGKILL");
    }
  }

  public waitForExit(timeoutMilliseconds: number): Promise<boolean> {
    if (this.exited) {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const index = this.exitWaiters.indexOf(done);

        if (index >= 0) {
          this.exitWaiters.splice(index, 1);
        }

        resolve(false);
      }, timeoutMilliseconds);

      const done = (): void => {
        clearTimeout(timer);
        resolve(true);
      };

      this.exitWaiters.push(done);
    });
  }

  public isRunning(): boolean {
    return !this.exited;
  }

  private listen(): void {
    this.child.stdin.on("error", () => undefined);
    const reader = createInterface({ input: this.child.stdout, crlfDelay: Infinity });

    reader.on("line", (text: string) => {
      const waiter = this.waiters.shift();

      if (waiter === undefined) {
        this.lines.push(text);
      } else {
        waiter({ kind: "line", text });
      }
    });

    reader.on("close", () => {
      this.ended = true;
      this.flushEnded();
    });

    this.child.once("exit", (code: number | null) => {
      this.exitCode = code;
      this.exited = true;
      this.flushEnded();

      for (const waiter of this.exitWaiters.splice(0)) {
        waiter();
      }
    });
  }

  private flushEnded(): void {
    if (!this.ended) {
      return;
    }

    for (const waiter of this.waiters.splice(0)) {
      waiter({ kind: "ended", exitCode: this.exitCode });
    }
  }
}
