import { describe, expect, it } from "vitest";

import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import { AlreadyStartedEngineProcessingException } from "../../../models/processings/engines/exceptions/AlreadyStartedEngineProcessingException.js";
import { EngineProcessingValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import { InvalidEngineStartProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineStartProcessingException.js";
import { NullEngineStartProcessingException } from "../../../models/processings/engines/exceptions/NullEngineStartProcessingException.js";
import {
  createEngineProcessingServiceTests,
  createRandomEngineStart,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.startEngine validations", () => {
  it("ShouldThrowValidationExceptionOnStartIfEngineStartIsNullAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const nullEngineStart = null as unknown as EngineStart;
    const nullEngineStartProcessingException = new NullEngineStartProcessingException("Engine start is null.");

    const expectedEngineProcessingValidationException = new EngineProcessingValidationException(
      "Engine processing validation error occurred, fix the errors and try again.",
      nullEngineStartProcessingException,
    );

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(nullEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it.each([0, -1, 1.5, Number.NaN, 2_147_483_648])("ShouldThrowValidationExceptionOnStartIfEngineStartIsInvalidAndLogIt", async (invalidWait) => {
    // given
    const tests = createEngineProcessingServiceTests();

    const invalidEngineStart: EngineStart = {
      ...createRandomEngineStart(),
      readinessWindowMilliseconds: invalidWait,
      readinessCeilingMilliseconds: invalidWait,
    };

    const invalidEngineStartProcessingException = new InvalidEngineStartProcessingException(
      "Invalid engine start. Please correct the errors and try again.",
    );

    invalidEngineStartProcessingException.upsertDataList("ReadinessWindowMilliseconds", "Value must be a whole number between 1 and 2147483647");
    invalidEngineStartProcessingException.upsertDataList("ReadinessCeilingMilliseconds", "Value must be a whole number between 1 and 2147483647");

    const expectedEngineProcessingValidationException = new EngineProcessingValidationException(
      "Engine processing validation error occurred, fix the errors and try again.",
      invalidEngineStartProcessingException,
    );

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(invalidEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowValidationExceptionOnStartIfEngineIsAlreadyStartedAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);

    const alreadyStartedEngineProcessingException = new AlreadyStartedEngineProcessingException(
      "Engine is already started. Quit it before starting another.",
    );

    const expectedEngineProcessingValidationException = new EngineProcessingValidationException(
      "Engine processing validation error occurred, fix the errors and try again.",
      alreadyStartedEngineProcessingException,
    );

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(createRandomEngineStart());

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
