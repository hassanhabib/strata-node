import { describe, expect, it } from "vitest";

import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";
import { createEngineServiceTests, expectSameExceptionAs, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.startEngine validations", () => {
  it("ShouldThrowValidationExceptionOnStartIfEngineStartIsNullAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const nullEngineStart = null as unknown as EngineStart;
    const nullEngineStartException = new NullEngineStartException("Engine start is null.");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      nullEngineStartException,
    );

    // when
    const startEngineTask = tests.engineService.startEngine(nullEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it.each(["", " ", "   "])("ShouldThrowValidationExceptionOnStartIfEngineStartIsInvalidAndLogIt", async (invalidText) => {
    // given
    const tests = createEngineServiceTests();

    const invalidEngineStart = {
      executablePath: invalidText,
      arguments: ["--serve", 42],
      workingDirectory: invalidText,
      errorLogPath: invalidText,
      environment: { NAME: 42 },
    } as unknown as EngineStart;

    const invalidEngineStartException = new InvalidEngineStartException(
      "Invalid engine start. Please correct the errors and try again.",
    );

    invalidEngineStartException.upsertDataList("ExecutablePath", "Text is required");
    invalidEngineStartException.upsertDataList("Arguments", "Every argument must be text");
    invalidEngineStartException.upsertDataList("Arguments", "--serve is added by the engine service");
    invalidEngineStartException.upsertDataList("WorkingDirectory", "Text is required when given");
    invalidEngineStartException.upsertDataList("ErrorLogPath", "Text is required when given");
    invalidEngineStartException.upsertDataList("Environment", "Every environment value must be text");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      invalidEngineStartException,
    );

    // when
    const startEngineTask = tests.engineService.startEngine(invalidEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
