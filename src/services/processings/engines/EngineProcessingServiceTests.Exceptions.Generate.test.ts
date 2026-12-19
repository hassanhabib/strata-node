import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import { EndedEngineProcessingException } from "../../../models/processings/engines/exceptions/EndedEngineProcessingException.js";
import { EngineProcessingDependencyException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { EngineProcessingDependencyValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingServiceException } from "../../../models/processings/engines/exceptions/EngineProcessingServiceException.js";
import { FailedEngineProcessingServiceException } from "../../../models/processings/engines/exceptions/FailedEngineProcessingServiceException.js";
import { FatalEngineProcessingException } from "../../../models/processings/engines/exceptions/FatalEngineProcessingException.js";
import { RefusedGenerationProcessingException } from "../../../models/processings/engines/exceptions/RefusedGenerationProcessingException.js";
import { SilentEngineProcessingException } from "../../../models/processings/engines/exceptions/SilentEngineProcessingException.js";
import {
  createEngineProcessingServiceTests,
  createRandomGenerationRequest,
  createRandomNumber,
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

  it("ShouldThrowDependencyExceptionOnGenerateIfEngineFailsFatallyAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const randomMessage = `verify: timed out at layer ${createRandomString()}`;

    const fatalEngineProcessingException = new FatalEngineProcessingException(`The engine failed and was ended: ${randomMessage}`);

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      fatalEngineProcessingException,
    );

    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(true);
    setEngineEvents(tests, [{ kind: "error", message: randomMessage, fatal: true }]);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowDependencyExceptionOnGenerateIfEngineEndsAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const randomExitCode = createRandomNumber(1, 255);

    const endedEngineProcessingException = new EndedEngineProcessingException(
      `The engine ended while a request ran (exit code ${randomExitCode}).`,
    );

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      endedEngineProcessingException,
    );

    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    setEngineEvents(tests, [{ kind: "ended", exitCode: randomExitCode }]);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowDependencyExceptionOnGenerateIfEngineIsSilentAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);

    const silentEngineProcessingException = new SilentEngineProcessingException(
      "The engine said nothing for 2 s while a request ran; it was ended.",
    );

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      silentEngineProcessingException,
    );

    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(true);
    setEngineEvents(tests, [{ kind: "silent" }, { kind: "silent" }, { kind: "silent" }, { kind: "silent" }, { kind: "ended", exitCode: 0 }]);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest(), { silenceLimitMilliseconds: 2_000 }).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(4);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowDependencyValidationExceptionOnGenerateIfEngineValidationErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const invalidGenerationRequestException = new InvalidGenerationRequestException(createRandomString());
    const engineValidationException = new EngineValidationException(createRandomString(), invalidGenerationRequestException);

    const expectedEngineProcessingDependencyValidationException = new EngineProcessingDependencyValidationException(
      "Engine processing dependency validation error occurred, fix the errors and try again.",
      invalidGenerationRequestException,
    );

    tests.engineServiceMock.sendGeneration.mockRejectedValue(engineValidationException);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyValidationException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyValidationException);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.sendGeneration, tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowDependencyExceptionOnGenerateIfEngineDependencyErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const engineDependencyException = new EngineDependencyException(createRandomString(), new Error(createRandomString()));

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      engineDependencyException,
    );

    tests.engineServiceMock.sendGeneration.mockRejectedValue(engineDependencyException);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.sendGeneration, tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowServiceExceptionOnGenerateIfServiceErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const serviceError = new Error(createRandomString());

    const failedEngineProcessingServiceException = new FailedEngineProcessingServiceException(
      "Failed engine processing service error occurred, contact support.",
      serviceError,
    );

    const expectedEngineProcessingServiceException = new EngineProcessingServiceException(
      "Engine processing service error occurred, contact support.",
      failedEngineProcessingServiceException,
    );

    tests.engineServiceMock.sendGeneration.mockRejectedValue(serviceError);

    // when
    const generateTask = tests.engineProcessingService.generate(createRandomGenerationRequest()).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingServiceException);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingServiceException);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.sendGeneration, tests.loggingBrokerMock.logError]);
  });
});
