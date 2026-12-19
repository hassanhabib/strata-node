import { randomInt, randomUUID } from "node:crypto";

import { expect, vi, type Mock } from "vitest";

import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { EngineEvent } from "../../../models/foundations/engines/EngineEvent.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationOutcome } from "../../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import type { EngineReady } from "../../../models/processings/engines/EngineReady.js";
import type { EngineService } from "../../foundations/engines/EngineService.js";
import { EngineProcessingService } from "./EngineProcessingService.js";

type EngineServiceShape = Pick<
  EngineService,
  | "startEngine"
  | "sendGeneration"
  | "sendControl"
  | "endEngineInput"
  | "retrieveEngineEvent"
  | "signalEngine"
  | "waitForEngineExit"
  | "retrieveEngineProcessId"
>;

export interface EngineProcessingServiceTests {
  readonly engineServiceMock: { readonly [K in keyof EngineServiceShape]: Mock<EngineServiceShape[K]> };
  readonly timeBrokerMock: { readonly [K in keyof TimeBroker]: Mock<TimeBroker[K]> };
  readonly loggingBrokerMock: { readonly [K in keyof LoggingBroker]: Mock<LoggingBroker[K]> };
  readonly engineProcessingService: EngineProcessingService;
}

export function createEngineProcessingServiceTests(): EngineProcessingServiceTests {
  const engineServiceMock = {
    startEngine: vi.fn<EngineServiceShape["startEngine"]>(),
    sendGeneration: vi.fn<EngineServiceShape["sendGeneration"]>(),
    sendControl: vi.fn<EngineServiceShape["sendControl"]>(),
    endEngineInput: vi.fn<EngineServiceShape["endEngineInput"]>(),
    retrieveEngineEvent: vi.fn<EngineServiceShape["retrieveEngineEvent"]>(),
    signalEngine: vi.fn<EngineServiceShape["signalEngine"]>(),
    waitForEngineExit: vi.fn<EngineServiceShape["waitForEngineExit"]>(),
    retrieveEngineProcessId: vi.fn<EngineServiceShape["retrieveEngineProcessId"]>(),
  };

  const timeBrokerMock = {
    retrieveCurrentMilliseconds: vi.fn<TimeBroker["retrieveCurrentMilliseconds"]>(() => 0),
    delay: vi.fn<TimeBroker["delay"]>(),
  };

  const loggingBrokerMock = {
    logInformation: vi.fn<LoggingBroker["logInformation"]>(),
    logWarning: vi.fn<LoggingBroker["logWarning"]>(),
    logError: vi.fn<LoggingBroker["logError"]>(),
    logCritical: vi.fn<LoggingBroker["logCritical"]>(),
  };

  const engineProcessingService = new EngineProcessingService(
    engineServiceMock as unknown as EngineService,
    timeBrokerMock,
    loggingBrokerMock,
  );

  return { engineServiceMock, timeBrokerMock, loggingBrokerMock, engineProcessingService };
}

// Starts an engine that reports READY with the given context, then forgets the calls that took.
export async function startEngine(tests: EngineProcessingServiceTests, maxContext = createRandomNumber(4096, 262_144)): Promise<void> {
  tests.engineServiceMock.startEngine.mockResolvedValue();
  tests.engineServiceMock.retrieveEngineEvent.mockResolvedValueOnce({ kind: "ready", maxContext, capabilities: [] });
  tests.engineServiceMock.retrieveEngineProcessId.mockResolvedValue(createRandomNumber());
  await tests.engineProcessingService.startEngine(createRandomEngineStart());
  vi.clearAllMocks();
}

// Gives the engine's output, one event per read, in order.
export function setEngineEvents(tests: EngineProcessingServiceTests, engineEvents: readonly EngineEvent[]): void {
  for (const engineEvent of engineEvents) {
    tests.engineServiceMock.retrieveEngineEvent.mockResolvedValueOnce(engineEvent);
  }
}

// Every mock function not in `verified` was never called.
export function verifyNoOtherCalls(tests: EngineProcessingServiceTests, verified: readonly Mock[]): void {
  for (const mock of [tests.engineServiceMock, tests.timeBrokerMock, tests.loggingBrokerMock]) {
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
  return { executablePath: `/${createRandomString()}/strata`, arguments: ["--native", createRandomString()] };
}

export function createRandomGenerationRequest(): GenerationRequest {
  return {
    tokenIds: Array.from({ length: createRandomNumber(1, 20) }, () => createRandomNumber(0, 150_000)),
    maxNewTokens: createRandomNumber(),
  };
}

export function createRandomGenerationOutcome(): GenerationOutcome {
  return {
    generatedTokens: createRandomNumber(),
    promptTokens: createRandomNumber(),
    promptMilliseconds: createRandomNumber(),
    decodeMilliseconds: createRandomNumber(),
    finishReason: "stop",
    fields: {},
  };
}

export function createRandomEngineReady(): EngineReady {
  return { maxContext: createRandomNumber(), capabilities: ["stop"], information: {}, processId: createRandomNumber() };
}

// Reads a whole generation: every token id it yields and the outcome it returns.
export async function readGeneration(
  generation: AsyncGenerator<number, GenerationOutcome, undefined>,
): Promise<{ tokenIds: number[]; outcome: GenerationOutcome }> {
  const tokenIds: number[] = [];

  for (;;) {
    const next = await generation.next();

    if (next.done === true) {
      return { tokenIds, outcome: next.value };
    }

    tokenIds.push(next.value);
  }
}
