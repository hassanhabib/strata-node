import { describe, expect, it } from "vitest";

import type { EngineControl } from "../../../models/foundations/engines/EngineControl.js";
import { createEngineServiceTests, startEngine, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.sendControl", () => {
  it.each<readonly [EngineControl, string]>([
    ["stop", "STOP\n"],
    ["quit", "QUIT\n"],
  ])("ShouldSendControl", async (inputEngineControl, expectedText) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    tests.processBrokerMock.writeProcessText.mockResolvedValue();

    // when
    await tests.engineService.sendControl(inputEngineControl);

    // then
    expect(tests.processBrokerMock.writeProcessText).toHaveBeenCalledTimes(1);
    expect(tests.processBrokerMock.writeProcessText).toHaveBeenCalledWith(expectedText);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.writeProcessText]);
  });
});
