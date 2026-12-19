import { describe, expect, it } from "vitest";

import { EngineClientDependencyException } from "../../models/clients/engines/exceptions/EngineClientDependencyException.js";
import { EngineClientServiceException } from "../../models/clients/engines/exceptions/EngineClientServiceException.js";
import { EngineClientValidationException } from "../../models/clients/engines/exceptions/EngineClientValidationException.js";
import { EngineProcessingDependencyException } from "../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { EngineProcessingDependencyValidationException } from "../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingServiceException } from "../../models/processings/engines/exceptions/EngineProcessingServiceException.js";
import { EngineProcessingValidationException } from "../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import {
  createEnginesClientTests,
  createFailingGeneration,
  createRandomGenerationRequest,
  createRandomString,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./EnginesClientTests.js";

describe("EnginesClient.generate exceptions", () => {
  it.each([
    (innerError: Error) => new EngineProcessingValidationException(createRandomString(), innerError),
    (innerError: Error) => new EngineProcessingDependencyValidationException(createRandomString(), innerError),
  ])("ShouldThrowClientValidationExceptionOnGenerateIfValidationErrorOccurs", async (createProcessingException) => {
    // given
    const tests = createEnginesClientTests();
    const innerError = new Error(createRandomString());
    const processingException = createProcessingException(innerError);
    const expectedException = new EngineClientValidationException("Engine client validation error occurred, fix the errors and try again.", innerError);
    tests.engineProcessingServiceMock.generate.mockReturnValue(createFailingGeneration(processingException));

    // when
    const task = tests.enginesClient.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.engineProcessingServiceMock.generate).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.engineProcessingServiceMock.generate]);
  });

  it.each([
    (innerError: Error) => new EngineProcessingDependencyException(createRandomString(), innerError),
    (innerError: Error) => new EngineProcessingServiceException(createRandomString(), innerError),
  ])("ShouldThrowClientDependencyExceptionOnGenerateIfDependencyErrorOccurs", async (createProcessingException) => {
    // given
    const tests = createEnginesClientTests();
    const innerError = new Error(createRandomString());
    const processingException = createProcessingException(innerError);
    const expectedException = new EngineClientDependencyException("Engine client dependency error occurred, contact support.", innerError);
    tests.engineProcessingServiceMock.generate.mockReturnValue(createFailingGeneration(processingException));

    // when
    const task = tests.enginesClient.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.engineProcessingServiceMock.generate).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.engineProcessingServiceMock.generate]);
  });

  it("ShouldThrowClientServiceExceptionOnGenerateIfServiceErrorOccurs", async () => {
    // given
    const tests = createEnginesClientTests();
    const serviceError = new Error(createRandomString());
    const expectedException = new EngineClientServiceException("Engine client service error occurred, contact support.", serviceError);
    tests.engineProcessingServiceMock.generate.mockReturnValue(createFailingGeneration(serviceError));

    // when
    const task = tests.enginesClient.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.engineProcessingServiceMock.generate).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.engineProcessingServiceMock.generate]);
  });
});
