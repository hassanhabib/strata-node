import { describe, expect, it } from "vitest";

import { EngineProcessingValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import { InvalidEngineQuitProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineQuitProcessingException.js";
import { createEngineProcessingServiceTests, expectSameExceptionAs, startEngine, verifyNoOtherCalls } from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.quitEngine validations", () => {
  it.each([0, -1, 1.5, Number.NaN, 2_147_483_648])("ShouldThrowValidationExceptionOnQuitIfEngineQuitIsInvalidAndLogIt", async (invalidWait) => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);

    const invalidEngineQuit = {
      quitWaitMilliseconds: invalidWait,
      terminateWaitMilliseconds: invalidWait,
      killWaitMilliseconds: invalidWait,
    };

    const invalidEngineQuitProcessingException = new InvalidEngineQuitProcessingException(
      "Invalid engine quit. Please correct the errors and try again.",
    );

    invalidEngineQuitProcessingException.upsertDataList("QuitWaitMilliseconds", "Value must be a whole number between 1 and 2147483647");
    invalidEngineQuitProcessingException.upsertDataList("TerminateWaitMilliseconds", "Value must be a whole number between 1 and 2147483647");
    invalidEngineQuitProcessingException.upsertDataList("KillWaitMilliseconds", "Value must be a whole number between 1 and 2147483647");

    const expectedEngineProcessingValidationException = new EngineProcessingValidationException(
      "Engine processing validation error occurred, fix the errors and try again.",
      invalidEngineQuitProcessingException,
    );

    // when
    const quitEngineTask = tests.engineProcessingService.quitEngine(invalidEngineQuit);

    // then
    const actualError = await quitEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
