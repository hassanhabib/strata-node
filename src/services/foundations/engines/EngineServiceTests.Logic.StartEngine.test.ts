import { describe, expect, it } from "vitest";

import {
  createEngineServiceTests,
  createRandomEngineStart,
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
});
