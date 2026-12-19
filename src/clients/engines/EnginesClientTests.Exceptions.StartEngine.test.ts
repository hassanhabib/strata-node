import { describe, expect, it } from "vitest";

import { EngineClientValidationException } from "../../models/clients/engines/exceptions/EngineClientValidationException.js";
import { EngineProcessingDependencyValidationException } from "../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingValidationException } from "../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import {
  createEnginesClientTests,
  createRandomString,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./EnginesClientTests.js";

describe("EnginesClient.startEngine exceptions", () => {
  it.each([
    (innerError: Error) => new EngineProcessingValidationException(createRandomString(), innerError),
    (innerError: Error) => new EngineProcessingDependencyValidationException(createRandomString(), innerError),
  ])("ShouldThrowClientValidationExceptionOnStartEngineIfValidationErrorOccurs", async (createProcessingException) => {
    // given
    const tests = createEnginesClientTests();
    const innerError = new Error(createRandomString());
    const processingException = createProcessingException(innerError);
    const expectedException = new EngineClientValidationException("Engine client validation error occurred, fix the errors and try again.", innerError);
    tests.engineProcessingServiceMock.startEngine.mockRejectedValue(processingException);

    // when
    const task = tests.enginesClient.startEngine({ executablePath: "/opt/strata/strata", arguments: [] });

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.engineProcessingServiceMock.startEngine).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.engineProcessingServiceMock.startEngine]);
  });
});
