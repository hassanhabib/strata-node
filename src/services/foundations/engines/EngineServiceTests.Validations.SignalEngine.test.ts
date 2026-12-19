import { describe, expect, it } from "vitest";

import type { EngineSignal } from "../../../models/foundations/engines/EngineSignal.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineSignalException } from "../../../models/foundations/engines/exceptions/InvalidEngineSignalException.js";
import {
  createEngineServiceTests,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.signalEngine validations", () => {
  it.each(["hangup", "", "SIGKILL"])("ShouldThrowValidationExceptionOnSignalEngineIfEngineSignalIsInvalidAndLogIt", async (invalidValue) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const innerException = new InvalidEngineSignalException("Invalid engine signal. Please correct the errors and try again.");
    innerException.upsertDataList("EngineSignal", "Value must be terminate or kill");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      innerException,
    );

    // when
    const task = tests.engineService.signalEngine(invalidValue as EngineSignal);

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
