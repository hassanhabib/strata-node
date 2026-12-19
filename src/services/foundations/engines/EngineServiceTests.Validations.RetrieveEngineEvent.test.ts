import { describe, expect, it } from "vitest";

import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineTimeoutException } from "../../../models/foundations/engines/exceptions/InvalidEngineTimeoutException.js";
import { NotStartedEngineException } from "../../../models/foundations/engines/exceptions/NotStartedEngineException.js";
import {
  createEngineServiceTests,
  createRandomNumber,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.retrieveEngineEvent validations", () => {
  it.each([0, -1, Number.NaN, 2_147_483_648])("ShouldThrowValidationExceptionOnRetrieveEngineEventIfTimeoutIsInvalidAndLogIt", async (invalidValue) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const innerException = new InvalidEngineTimeoutException("Invalid engine timeout. Please correct the errors and try again.");
    innerException.upsertDataList("TimeoutMilliseconds", "Value is out of range");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      innerException,
    );

    // when
    const task = tests.engineService.retrieveEngineEvent(invalidValue);

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowValidationExceptionOnRetrieveEngineEventIfEngineIsNotStartedAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const innerException = new NotStartedEngineException("Engine is not started. Start it and try again.");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      innerException,
    );

    // when
    const task = tests.engineService.retrieveEngineEvent(createRandomNumber());

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
