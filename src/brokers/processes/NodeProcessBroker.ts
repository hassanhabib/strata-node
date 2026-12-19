import { spawn, type ChildProcessWithoutNullStreams, type StdioNull } from "node:child_process";
import { once } from "node:events";
import { open } from "node:fs/promises";
import { createInterface } from "node:readline";
import { finished } from "node:stream/promises";
import { promisify } from "node:util";

import type { ProcessStart } from "../../models/brokers/processes/ProcessStart.js";
import type { ProcessBroker } from "./ProcessBroker.js";

// A child process over node:child_process. Standard output is read through readline; standard
// error is dropped, or appended to a log file the broker opens and hands to the child.
export class NodeProcessBroker implements ProcessBroker {
  private child!: ChildProcessWithoutNullStreams;
  private lines!: AsyncIterator<string, undefined>;
  private exit!: Promise<number | null>;

  public async startProcess(processStart: ProcessStart): Promise<void> {
    await this.spawnProcess(processStart, "ignore");
  }

  public async startProcessWithErrorLog(processStart: ProcessStart, errorLogPath: string): Promise<void> {
    const errorLog = await open(errorLogPath, "a");
    const spawned = this.spawnProcess(processStart, errorLog.fd);
    await errorLog.close();
    await spawned;
  }

  public writeProcessText(text: string): Promise<void> {
    const write = promisify(this.child.stdin.write.bind(this.child.stdin)) as (text: string) => Promise<void>;

    return write(text);
  }

  public endProcessInput(): Promise<void> {
    this.child.stdin.end();

    return finished(this.child.stdin);
  }

  public readProcessLine(): Promise<IteratorResult<string, undefined>> {
    return this.lines.next();
  }

  public async signalProcess(signal: NodeJS.Signals): Promise<boolean> {
    return this.child.kill(signal);
  }

  public waitForProcessExit(): Promise<number | null> {
    return this.exit;
  }

  public selectProcessId(): number | undefined {
    return this.child.pid;
  }

  private async spawnProcess(processStart: ProcessStart, standardError: StdioNull | number): Promise<void> {
    this.child = spawn(processStart.executablePath, [...processStart.arguments], {
      cwd: processStart.workingDirectory,
      env: processStart.environment,
      stdio: ["pipe", "pipe", standardError],
      windowsHide: true,
    }) as unknown as ChildProcessWithoutNullStreams;

    // Failed writes reach their own callbacks; these listeners keep a broken pipe or a late
    // process error from becoming an unhandled event.
    this.child.stdin.on("error", ignoreEvent);
    this.child.on("error", ignoreEvent);
    this.lines = createInterface({ input: this.child.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]();
    this.exit = new Promise((resolve) => this.child.once("exit", resolve));
    await once(this.child, "spawn");
  }
}

function ignoreEvent(): void {}
