import { randomBytes, randomUUID } from "node:crypto";

import { expect, vi, type Mock } from "vitest";

import type { HashBroker } from "../../../brokers/hashes/HashBroker.js";
import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { ArtifactService } from "./ArtifactService.js";

export interface ArtifactServiceTests {
  readonly hashBrokerMock: { readonly [K in keyof HashBroker]: Mock<HashBroker[K]> };
  readonly loggingBrokerMock: { readonly [K in keyof LoggingBroker]: Mock<LoggingBroker[K]> };
  readonly artifactService: ArtifactService;
}

export function createArtifactServiceTests(): ArtifactServiceTests {
  const hashBrokerMock = { calculateFileSha256: vi.fn<HashBroker["calculateFileSha256"]>() };

  const loggingBrokerMock = {
    logInformation: vi.fn<LoggingBroker["logInformation"]>(),
    logWarning: vi.fn<LoggingBroker["logWarning"]>(),
    logError: vi.fn<LoggingBroker["logError"]>(),
    logCritical: vi.fn<LoggingBroker["logCritical"]>(),
  };

  return { hashBrokerMock, loggingBrokerMock, artifactService: new ArtifactService(hashBrokerMock, loggingBrokerMock) };
}

// Every mock function not in `verified` was never called.
export function verifyNoOtherCalls(tests: ArtifactServiceTests, verified: readonly Mock[]): void {
  for (const mock of [tests.hashBrokerMock, tests.loggingBrokerMock]) {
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

export function createRandomSha256(): string {
  return randomBytes(32).toString("hex");
}

export function createErrorWithCode(code: string): Error {
  return Object.assign(new Error(createRandomString()), { code });
}

// A release's checksum list holding the given file among others, the way sha256sum writes it.
export function createChecksumsText(fileName: string, sha256: string): string {
  return [
    `${createRandomSha256()}  ${createRandomString()}.tar.gz`,
    `${sha256.toUpperCase()} *${fileName}`,
    `${createRandomSha256()}  ${createRandomString()}.zip`,
  ].join("\r\n");
}
