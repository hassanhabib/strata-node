import { describe, expect, it } from "vitest";

import type { EngineReady } from "../../../models/processings/engines/EngineReady.js";
import {
  createEngineProcessingServiceTests,
  createRandomEngineStart,
  createRandomNumber,
  createRandomString,
  setEngineEvents,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.startEngine", () => {
  it("ShouldStartEngine", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const randomReadinessWindow = createRandomNumber(1_000, 60_000);
    const randomEngineStart = { ...createRandomEngineStart(), readinessWindowMilliseconds: randomReadinessWindow };
    const inputEngineStart = structuredClone(randomEngineStart);
    const randomMaxContext = createRandomNumber(4096, 262_144);
    const randomProcessId = createRandomNumber();
    const randomValue = createRandomString();

    const expectedEngineReady: EngineReady = {
      maxContext: randomMaxContext,
      capabilities: ["stop", "hold"],
      information: { engine: randomValue, kv: "q8_0" },
      processId: randomProcessId,
    };

    tests.engineServiceMock.startEngine.mockResolvedValue();
    tests.engineServiceMock.retrieveEngineProcessId.mockResolvedValue(randomProcessId);

    setEngineEvents(tests, [
      { kind: "other", text: "strata serve: loading" },
      { kind: "information", values: { engine: randomValue } },
      { kind: "information", values: { kv: "q8_0" } },
      { kind: "ready", maxContext: randomMaxContext, capabilities: ["stop", "hold"] },
    ]);

    // when
    const actualEngineReady = await tests.engineProcessingService.startEngine(inputEngineStart);

    // then
    expect(actualEngineReady).toEqual(expectedEngineReady);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledWith(inputEngineStart);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(4);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledWith(randomReadinessWindow);
    expect(tests.engineServiceMock.retrieveEngineProcessId).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.retrieveCurrentMilliseconds).toHaveBeenCalledTimes(5);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.startEngine,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.engineServiceMock.retrieveEngineProcessId,
      tests.timeBrokerMock.retrieveCurrentMilliseconds,
    ]);
  });
});
