import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineNotReadyException } from "../../../models/foundations/engines/exceptions/EngineNotReadyException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import { FailedEngineServiceException } from "../../../models/foundations/engines/exceptions/FailedEngineServiceException.js";
import { caught, createEngineServiceTests, createRandomString, expectSameExceptionAs, line } from "./EngineServiceTests.js";

function systemError(code: string): Error {
  return Object.assign(new Error(`${code}: ${createRandomString()}`), { code });
}

describe("EngineService exceptions", () => {
  it("ShouldThrowDependencyExceptionOnStartIfProcessCannotStartAndLogItAsync", async () => {
    // given
    const { engineService, processBrokerMock, loggingBrokerMock } = createEngineServiceTests();
    const spawnError = systemError("ENOENT");
    processBrokerMock.startProcess.mockRejectedValueOnce(spawnError);

    const expectedEngineDependencyException = new EngineDependencyException(
      "Engine dependency error occurred, contact support.",
      new FailedEngineDependencyException("Failed engine dependency error occurred, contact support.", spawnError),
    );

    // when
    const actualException = await caught(engineService.startEngine({ executablePath: createRandomString(), arguments: [] }));

    // then
    expectSameExceptionAs(actualException, expectedEngineDependencyException);
    expectSameExceptionAs(loggingBrokerMock.logCritical.mock.calls[0]?.[0], expectedEngineDependencyException);
  });

  it("ShouldThrowDependencyExceptionOnStartIfEngineEndsBeforeReadyAsync", async () => {
    // given
    const { engineService } = createEngineServiceTests([
      line("ERR cudaMalloc failed: out of memory"),
      { kind: "ended", exitCode: 3 },
    ]);

    const expectedEngineDependencyException = new EngineDependencyException(
      "Engine dependency error occurred, contact support.",
      new EngineNotReadyException("The engine ended before it reported READY (exit code 3): cudaMalloc failed: out of memory"),
    );

    // when
    const actualException = await caught(engineService.startEngine({ executablePath: createRandomString(), arguments: [] }));

    // then
    expectSameExceptionAs(actualException, expectedEngineDependencyException);
    expect(engineService.isRunning()).toBe(false);
  });

  it("ShouldKillEngineAndThrowDependencyExceptionOnStartIfReadinessWindowPassesAsync", async () => {
    // given
    const { engineService, processHandleMock, timeBrokerMock } = createEngineServiceTests();
    processHandleMock.readLine.mockResolvedValue({ kind: "timeout" });
    let now = 0;
    timeBrokerMock.nowMilliseconds.mockImplementation(() => (now += 30_000));

    const expectedEngineDependencyException = new EngineDependencyException(
      "Engine dependency error occurred, contact support.",
      new EngineNotReadyException("The engine did not report READY within 60 s of its last sign of life."),
    );

    // when
    const actualException = await caught(
      engineService.startEngine({ executablePath: createRandomString(), arguments: [], readinessWindowMilliseconds: 60_000 }),
    );

    // then
    expectSameExceptionAs(actualException, expectedEngineDependencyException);
    expect(processHandleMock.kill).toHaveBeenCalledTimes(1);
  });

  it("ShouldThrowDependencyExceptionOnSendGenerationIfPipeIsBrokenAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });
    const pipeError = systemError("EPIPE");
    processHandleMock.writeLine.mockRejectedValueOnce(pipeError);

    const expectedEngineDependencyException = new EngineDependencyException(
      "Engine dependency error occurred, contact support.",
      new FailedEngineDependencyException("Failed engine dependency error occurred, contact support.", pipeError),
    );

    // when
    const actualException = await caught(engineService.sendGeneration({ tokenIds: [1, 2], maxNewTokens: 4 }));

    // then
    expectSameExceptionAs(actualException, expectedEngineDependencyException);
  });

  it("ShouldThrowServiceExceptionOnReadEventIfServiceErrorOccursAndLogItAsync", async () => {
    // given
    const { engineService, processHandleMock, loggingBrokerMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });
    const serviceError = new Error(createRandomString());
    processHandleMock.readLine.mockRejectedValueOnce(serviceError);

    const expectedEngineServiceException = new EngineServiceException(
      "Engine service error occurred, contact support.",
      new FailedEngineServiceException("Failed engine service error occurred, contact support.", serviceError),
    );

    // when
    const actualException = await caught(engineService.readEvent(1));

    // then
    expectSameExceptionAs(actualException, expectedEngineServiceException);
    expectSameExceptionAs(loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineServiceException);
  });
});
