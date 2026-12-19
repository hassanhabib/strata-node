import { randomInt, randomUUID } from "node:crypto";

import { expect, vi, type Mock } from "vitest";

import type { GenerationOutcome } from "../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../models/foundations/engines/GenerationRequest.js";
import type { EngineReady } from "../../models/processings/engines/EngineReady.js";
import type { EngineProcessingService } from "../../services/processings/engines/EngineProcessingService.js";
import { EnginesClient } from "./EnginesClient.js";

type EngineProcessingShape = Pick<EngineProcessingService, "startEngine" | "generate" | "generateAll" | "quitEngine">;

export interface EnginesClientTests {
  readonly engineProcessingServiceMock: { readonly [K in keyof EngineProcessingShape]: Mock<EngineProcessingShape[K]> };
  readonly enginesClient: EnginesClient;
}

export function createEnginesClientTests(): EnginesClientTests {
  const engineProcessingServiceMock = {
    startEngine: vi.fn<EngineProcessingShape["startEngine"]>(),
    generate: vi.fn<EngineProcessingShape["generate"]>(),
    generateAll: vi.fn<EngineProcessingShape["generateAll"]>(),
    quitEngine: vi.fn<EngineProcessingShape["quitEngine"]>(),
  };

  return {
    engineProcessingServiceMock,
    enginesClient: new EnginesClient(engineProcessingServiceMock as unknown as EngineProcessingService),
  };
}

// Every mock function not in `verified` was never called.
export function verifyNoOtherCalls(tests: EnginesClientTests, verified: readonly Mock[]): void {
  for (const [name, mockFunction] of Object.entries(tests.engineProcessingServiceMock) as Array<[string, Mock]>) {
    if (!verified.includes(mockFunction)) {
      expect(mockFunction.mock.calls, `${name} was called`).toEqual([]);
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

export function createRandomGenerationRequest(): GenerationRequest {
  return { tokenIds: [createRandomNumber(), createRandomNumber()], maxNewTokens: createRandomNumber() };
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

// A generation that yields the given token ids and returns the outcome.
export async function* createGeneration(
  tokenIds: readonly number[],
  outcome: GenerationOutcome,
): AsyncGenerator<number, GenerationOutcome, undefined> {
  yield* tokenIds;

  return outcome;
}

// A generation that fails on its first read.
export async function* createFailingGeneration(error: Error): AsyncGenerator<number, GenerationOutcome, undefined> {
  throw error;
}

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
