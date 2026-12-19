import { describe, expect, it } from "vitest";

import type { EngineSignal } from "../../../models/foundations/engines/EngineSignal.js";
import { createEngineServiceTests, startEngine, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.signalEngine", () => {
  it.each<readonly [EngineSignal, NodeJS.Signals]>([
    ["terminate", "SIGTERM"],
    ["kill", "SIGKILL"],
  ])("ShouldSignalEngine", async (inputEngineSignal, expectedProcessSignal) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    tests.processBrokerMock.signalProcess.mockResolvedValue(true);

    // when
    await tests.engineService.signalEngine(inputEngineSignal);

    // then
    expect(tests.processBrokerMock.signalProcess).toHaveBeenCalledTimes(1);
    expect(tests.processBrokerMock.signalProcess).toHaveBeenCalledWith(expectedProcessSignal);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.signalProcess]);
  });
});
