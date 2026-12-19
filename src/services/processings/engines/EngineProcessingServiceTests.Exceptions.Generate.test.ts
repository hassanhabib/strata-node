import { describe, expect, it } from "vitest";

import { EngineProcessingDependencyValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { RefusedGenerationProcessingException } from "../../../models/processings/engines/exceptions/RefusedGenerationProcessingException.js";
import {
  createEngineProcessingServiceTests,
  createRandomGenerationRequest,
  createRandomString,
  expectSameExceptionAs,
  setEngineEvents,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.generate exceptions", () => {
  it("ShouldThrowDependencyValidationExceptionOnGenerateIfEngineRefusesRequestAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const randomMessage = createRandomString();

    const refusedGenerationProcessingException = new RefusedGenerationProcessingException(
      `The engine refused the request: ${randomMessage}`,
    );

    const expectedEngineProcessingDependencyValidationException = new EngineProcessingDependencyValidationException(
      "Engine processing dependency validation error occurred, fix the errors and try again.",
      refusedGenerationProcessingException,
    );

    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    setEngineEvents(tests, [{ kind: "error", message: randomMessage, fatal: false }]);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyValidationException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyValidationException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.loggingBrokerMock.logError,
    ]);
  });
});
