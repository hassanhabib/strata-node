import { describe, expect, it } from "vitest";

import {
  createEngineServiceTests,
  createRandomEngineStart,
  createRandomString,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.startEngine", () => {
  it("ShouldStartEngine", async () => {
    // given
    const tests = createEngineServiceTests();
    const randomEngineStart = createRandomEngineStart();
    const inputEngineStart = structuredClone(randomEngineStart);

    const expectedProcessStart = {
      executablePath: inputEngineStart.executablePath,
      arguments: ["--serve", ...inputEngineStart.arguments],
      workingDirectory: inputEngineStart.workingDirectory,
      environment: inputEngineStart.environment,
    };

    tests.processBrokerMock.startProcess.mockResolvedValue();

    // when
    await tests.engineService.startEngine(inputEngineStart);

    // then
    expect(tests.processBrokerMock.startProcess).toHaveBeenCalledTimes(1);
    expect(tests.processBrokerMock.startProcess).toHaveBeenCalledWith(expectedProcessStart);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.startProcess]);
  });

  it("ShouldStartEngineWithErrorLog", async () => {
    // given
    const tests = createEngineServiceTests();
    const randomErrorLogPath = `/${createRandomString()}/engine.log`;
    const randomEngineStart = { ...createRandomEngineStart(), errorLogPath: randomErrorLogPath };
    const inputEngineStart = structuredClone(randomEngineStart);

    const expectedProcessStart = {
      executablePath: inputEngineStart.executablePath,
      arguments: ["--serve", ...inputEngineStart.arguments],
      workingDirectory: inputEngineStart.workingDirectory,
      environment: inputEngineStart.environment,
    };

    tests.processBrokerMock.startProcessWithErrorLog.mockResolvedValue();

    // when
    await tests.engineService.startEngine(inputEngineStart);

    // then
    expect(tests.processBrokerMock.startProcessWithErrorLog).toHaveBeenCalledTimes(1);
    expect(tests.processBrokerMock.startProcessWithErrorLog).toHaveBeenCalledWith(expectedProcessStart, randomErrorLogPath);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.startProcessWithErrorLog]);
  });
});
