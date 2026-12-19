import { describe, expect, it } from "vitest";

import type { EngineControl } from "../../../models/foundations/engines/EngineControl.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineControlException } from "../../../models/foundations/engines/exceptions/InvalidEngineControlException.js";
import {
  createEngineServiceTests,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.sendControl validations", () => {
  it.each(["pause", "", "STOP"])("ShouldThrowValidationExceptionOnSendControlIfEngineControlIsInvalidAndLogIt", async (invalidValue) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const innerException = new InvalidEngineControlException("Invalid engine control. Please correct the errors and try again.");
    innerException.upsertDataList("EngineControl", "Value must be stop or quit");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      innerException,
    );

    // when
    const task = tests.engineService.sendControl(invalidValue as EngineControl);

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
