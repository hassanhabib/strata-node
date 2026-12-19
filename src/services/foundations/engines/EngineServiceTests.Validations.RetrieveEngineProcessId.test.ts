import { describe, expect, it } from "vitest";

import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { NotStartedEngineException } from "../../../models/foundations/engines/exceptions/NotStartedEngineException.js";
import {
  createEngineServiceTests,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.retrieveEngineProcessId validations", () => {
  it("ShouldThrowValidationExceptionOnRetrieveEngineProcessIdIfEngineIsNotStartedAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const innerException = new NotStartedEngineException("Engine is not started. Start it and try again.");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      innerException,
    );

    // when
    const task = tests.engineService.retrieveEngineProcessId();

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
