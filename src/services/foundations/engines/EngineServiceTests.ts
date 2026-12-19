import { randomUUID } from "node:crypto";

import { expect, vi, type Mock } from "vitest";

import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ProcessBroker } from "../../../brokers/processes/ProcessBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { ProcessHandle } from "../../../models/brokers/processes/ProcessHandle.js";
import type { ProcessLine } from "../../../models/brokers/processes/ProcessLine.js";
import { EngineService } from "./EngineService.js";

export interface ProcessHandleMock {
  readonly writeLine: Mock<(text: string) => Promise<void>>;
  readonly readLine: Mock<(timeoutMilliseconds: number) => Promise<ProcessLine>>;
  readonly closeInput: Mock<() => Promise<void>>;
  readonly terminate: Mock<() => Promise<void>>;
  readonly kill: Mock<() => Promise<void>>;
  readonly waitForExit: Mock<(timeoutMilliseconds: number) => Promise<boolean>>;
  readonly isRunning: Mock<() => boolean>;
  processId: number | undefined;
}

export interface LoggingBrokerMock {
  readonly logInformation: Mock<(message: string) => Promise<void>>;
  readonly logWarning: Mock<(message: string) => Promise<void>>;
  readonly logError: Mock<(error: Error) => Promise<void>>;
  readonly logCritical: Mock<(error: Error) => Promise<void>>;
}

export function createLoggingBrokerMock(): LoggingBrokerMock {
  return {
    logInformation: vi.fn(async () => {}),
    logWarning: vi.fn(async () => {}),
    logError: vi.fn(async () => {}),
    logCritical: vi.fn(async () => {}),
  };
}

// A process whose standard output is the given lines, in order, then the end of the output.
export function createProcessHandleMock(lines: readonly ProcessLine[] = []): ProcessHandleMock {
  const queue = [...lines];

  return {
    writeLine: vi.fn(async () => {}),
    readLine: vi.fn(async () => queue.shift() ?? { kind: "ended", exitCode: 0 }),
    closeInput: vi.fn(async () => {}),
    terminate: vi.fn(async () => {}),
    kill: vi.fn(async () => {}),
    waitForExit: vi.fn(async () => true),
    isRunning: vi.fn(() => true),
    processId: 4242,
  };
}

export function line(text: string): ProcessLine {
  return { kind: "line", text };
}

export function createEngineServiceTests(lines: readonly ProcessLine[] = [line("READY 32768 stop hold")]): {
  processBrokerMock: { readonly startProcess: Mock };
  processHandleMock: ProcessHandleMock;
  timeBrokerMock: { readonly nowMilliseconds: Mock<() => number> };
  loggingBrokerMock: LoggingBrokerMock;
  engineService: EngineService;
} {
  const processHandleMock = createProcessHandleMock(lines);
  const processBrokerMock = { startProcess: vi.fn(async () => processHandleMock as unknown as ProcessHandle) };
  const timeBrokerMock = { nowMilliseconds: vi.fn(() => 0) };
  const loggingBrokerMock = createLoggingBrokerMock();

  const engineService = new EngineService(
    processBrokerMock as unknown as ProcessBroker,
    timeBrokerMock as unknown as TimeBroker,
    loggingBrokerMock as unknown as LoggingBroker,
  );

  return { processBrokerMock, processHandleMock, timeBrokerMock, loggingBrokerMock, engineService };
}

export function createRandomString(): string {
  return randomUUID();
}

export function createRandomTokenIds(count = 1 + Math.floor(Math.random() * 20)): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * 150_000));
}

interface ExceptionShape {
  readonly name: string;
  readonly message: string;
  readonly innerError?: Error;
  readonly data?: Map<string, string[]>;
}

export function expectSameExceptionAs(actual: unknown, expected: Error): void {
  const actualShape = actual as ExceptionShape;
  const expectedShape = expected as unknown as ExceptionShape;

  expect(actualShape.name).toBe(expectedShape.name);
  expect(actualShape.message).toBe(expectedShape.message);
  expect([...(actualShape.data ?? new Map())]).toEqual([...(expectedShape.data ?? new Map())]);

  if (expectedShape.innerError === undefined) {
    expect(actualShape.innerError).toBeUndefined();
    return;
  }

  expect(actualShape.innerError).toBeDefined();
  expectSameExceptionAs(actualShape.innerError, expectedShape.innerError);
}

export async function caught(task: Promise<unknown>): Promise<unknown> {
  return await task.then(() => undefined, (error: unknown) => error);
}
