import { randomInt, randomUUID } from "node:crypto";

import { expect, vi, type Mock } from "vitest";

import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ProcessBroker } from "../../../brokers/processes/ProcessBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { EngineService } from "./EngineService.js";

export interface EngineServiceTests {
  readonly processBrokerMock: { readonly [K in keyof ProcessBroker]: Mock<ProcessBroker[K]> };
  readonly timeBrokerMock: { readonly [K in keyof TimeBroker]: Mock<TimeBroker[K]> };
  readonly loggingBrokerMock: { readonly [K in keyof LoggingBroker]: Mock<LoggingBroker[K]> };
  readonly engineService: EngineService;
}

export function createEngineServiceTests(): EngineServiceTests {
  const processBrokerMock = {
    startProcess: vi.fn<ProcessBroker["startProcess"]>(),
    startProcessWithErrorLog: vi.fn<ProcessBroker["startProcessWithErrorLog"]>(),
    writeProcessText: vi.fn<ProcessBroker["writeProcessText"]>(),
    endProcessInput: vi.fn<ProcessBroker["endProcessInput"]>(),
    readProcessLine: vi.fn<ProcessBroker["readProcessLine"]>(),
    signalProcess: vi.fn<ProcessBroker["signalProcess"]>(),
    waitForProcessExit: vi.fn<ProcessBroker["waitForProcessExit"]>(),
    selectProcessId: vi.fn<ProcessBroker["selectProcessId"]>(),
  };

  const timeBrokerMock = {
    retrieveCurrentMilliseconds: vi.fn<TimeBroker["retrieveCurrentMilliseconds"]>(),
    delay: vi.fn<TimeBroker["delay"]>(),
  };

  const loggingBrokerMock = {
    logInformation: vi.fn<LoggingBroker["logInformation"]>(),
    logWarning: vi.fn<LoggingBroker["logWarning"]>(),
    logError: vi.fn<LoggingBroker["logError"]>(),
    logCritical: vi.fn<LoggingBroker["logCritical"]>(),
  };

  const engineService = new EngineService(processBrokerMock, timeBrokerMock, loggingBrokerMock);

  return { processBrokerMock, timeBrokerMock, loggingBrokerMock, engineService };
}

// Starts the engine through the service, then forgets the calls that took, so a test verifies
// only its own.
export async function startEngine(tests: EngineServiceTests): Promise<void> {
  tests.processBrokerMock.startProcess.mockResolvedValue();
  await tests.engineService.startEngine(createRandomEngineStart());
  vi.clearAllMocks();
}

// Every mock function not in `verified` was never called.
export function verifyNoOtherCalls(tests: EngineServiceTests, verified: readonly Mock[]): void {
  const mocks = [tests.processBrokerMock, tests.timeBrokerMock, tests.loggingBrokerMock];

  for (const mock of mocks) {
    for (const [name, mockFunction] of Object.entries(mock) as Array<[string, Mock]>) {
      if (!verified.includes(mockFunction)) {
        expect(mockFunction.mock.calls, `${name} was called`).toEqual([]);
      }
    }
  }
}

// Same type, message and data, all the way down the inner errors.
export function expectSameExceptionAs(actual: unknown, expected: Error): void {
  expect(actual).toBeInstanceOf(expected.constructor);
  const actualError = actual as Error & { data?: unknown; innerError?: unknown };
  const expectedError = expected as Error & { data?: unknown; innerError?: unknown };
  expect(actualError.message).toBe(expectedError.message);
  expect(actualError.data).toEqual(expectedError.data);

  if (expectedError.innerError instanceof Error) {
    expectSameExceptionAs(actualError.innerError, expectedError.innerError);
  }
}

export function createRandomString(): string {
  return randomUUID();
}

export function createRandomNumber(minimum = 1, maximum = 10_000): number {
  return randomInt(minimum, maximum + 1);
}

export function createRandomEngineStart(): EngineStart {
  return {
    executablePath: `/${createRandomString()}/strata`,
    arguments: ["--native", createRandomString(), "--max-context", String(createRandomNumber())],
    workingDirectory: `/${createRandomString()}`,
    environment: { [createRandomString()]: createRandomString() },
  };
}

export function createRandomGenerationRequest(): GenerationRequest {
  return {
    tokenIds: Array.from({ length: createRandomNumber(1, 20) }, () => createRandomNumber(0, 150_000)),
    maxNewTokens: createRandomNumber(),
  };
}

export function createErrorWithCode(code: string): Error {
  return Object.assign(new Error(createRandomString()), { code });
}

// A promise that never settles: a read the engine never answers.
export function createPendingPromise<T>(): Promise<T> {
  return new Promise<T>(() => {});
}
