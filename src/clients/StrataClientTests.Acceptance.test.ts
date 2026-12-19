import { createHash } from "node:crypto";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { EngineClientDependencyException } from "../models/clients/engines/exceptions/EngineClientDependencyException.js";
import { EngineClientValidationException } from "../models/clients/engines/exceptions/EngineClientValidationException.js";
import { RefusedGenerationProcessingException } from "../models/processings/engines/exceptions/RefusedGenerationProcessingException.js";
import { NotReadyEngineProcessingException } from "../models/processings/engines/exceptions/NotReadyEngineProcessingException.js";
import { StrataClient } from "./StrataClient.js";

// The real brokers against a stand-in engine that speaks Strata's line protocol. The stand-in is
// started through a shell launcher, so these run where a shell does: Linux and macOS.
describe.skipIf(process.platform === "win32")("StrataClient acceptance", () => {
  let folder = "";
  let launcherPath = "";
  let client = new StrataClient();

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "strata-node-"));
    launcherPath = join(folder, "strata");
    const fakeEnginePath = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fakeEngine.mjs");
    await writeFile(launcherPath, `#!/bin/sh\nexec "${process.execPath}" "${fakeEnginePath}" "$@"\n`);
    await chmod(launcherPath, 0o755);
  });

  afterEach(async () => {
    await client.engines.quitEngine({ quitWaitMilliseconds: 2_000, terminateWaitMilliseconds: 2_000, killWaitMilliseconds: 2_000 });
    client = new StrataClient();
  });

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it("ShouldStartGenerateAndQuitEngine", async () => {
    // given
    const inputEngineStart = { executablePath: launcherPath, arguments: ["--native", "pack"] };
    const inputGenerationRequest = { tokenIds: [1, 2, 3], maxNewTokens: 5 };

    // when
    const actualEngineReady = await client.engines.startEngine(inputEngineStart);
    const actualGenerationResult = await client.engines.generateAll(inputGenerationRequest);
    await client.engines.quitEngine();

    // then
    expect(actualEngineReady).toMatchObject({ maxContext: 4096, capabilities: ["stop", "hold"], information: { engine: "fake", kv: "q8_0" } });
    expect(actualEngineReady.processId).toBeGreaterThan(0);
    expect(actualGenerationResult.tokenIds).toEqual([1001, 1002, 1003, 1001, 1002]);
    expect(actualGenerationResult.outcome).toMatchObject({ generatedTokens: 5, promptTokens: 3, finishReason: "length" });
  });

  it("ShouldStopGenerationIfSignalIsAborted", async () => {
    // given
    await client.engines.startEngine({ executablePath: launcherPath, arguments: [] });
    const abortController = new AbortController();
    const tokenIds: number[] = [];

    // when
    const generation = client.engines.generate({ tokenIds: [1], maxNewTokens: 100_000 }, { signal: abortController.signal });

    for (;;) {
      const next = await generation.next();

      if (next.done === true) {
        // then
        expect(next.value.finishReason).toBe("cancel");
        expect(tokenIds.length).toBeGreaterThanOrEqual(3);
        expect(tokenIds.length).toBeLessThan(100_000);
        break;
      }

      tokenIds.push(next.value);

      if (tokenIds.length === 3) {
        abortController.abort();
      }
    }
  });

  it("ShouldThrowClientValidationExceptionIfEngineRefusesRequest", async () => {
    // given
    await client.engines.startEngine({ executablePath: launcherPath, arguments: [] });

    // when
    const generationTask = client.engines.generateAll({ tokenIds: [5, 666], maxNewTokens: 4 });

    // then
    const actualError = await generationTask.catch((error: unknown) => error);
    expect(actualError).toBeInstanceOf(EngineClientValidationException);
    expect((actualError as EngineClientValidationException).innerError).toBeInstanceOf(RefusedGenerationProcessingException);
    const afterRefusal = await client.engines.generateAll({ tokenIds: [7], maxNewTokens: 2 });
    expect(afterRefusal.tokenIds).toEqual([1007, 1007]);
  });

  it("ShouldThrowClientDependencyExceptionIfEngineFailsToStart", async () => {
    // when
    const startTask = client.engines.startEngine({ executablePath: launcherPath, arguments: ["--fail-start"] });

    // then
    const actualError = await startTask.catch((error: unknown) => error);
    expect(actualError).toBeInstanceOf(EngineClientDependencyException);
    const innerError = (actualError as EngineClientDependencyException).innerError;
    expect(innerError).toBeInstanceOf(NotReadyEngineProcessingException);
    expect(innerError.message).toBe("The engine ended before it was ready (exit code 3): cudaMalloc failed: out of memory.");
  });

  it("ShouldThrowClientDependencyExceptionIfEngineIsMissing", async () => {
    // when
    const startTask = client.engines.startEngine({ executablePath: join(folder, "missing-strata"), arguments: [] });

    // then
    const actualError = await startTask.catch((error: unknown) => error);
    expect(actualError).toBeInstanceOf(EngineClientDependencyException);
  });

  it("ShouldVerifyArtifact", async () => {
    // given
    const artifactPath = join(folder, "strata-linux-x64.tar.gz");
    const artifactBytes = Buffer.from(`strata ${Date.now()}`);
    await writeFile(artifactPath, artifactBytes);
    const sha256 = createHash("sha256").update(artifactBytes).digest("hex");
    const checksumsText = `${sha256}  strata-linux-x64.tar.gz\n`;

    // when
    const actualArtifactVerification = await client.artifacts.verifyArtifact({
      artifactPath,
      fileName: "strata-linux-x64.tar.gz",
      checksumsText,
    });

    // then
    expect(actualArtifactVerification).toEqual({ artifactPath, fileName: "strata-linux-x64.tar.gz", sha256 });
  });
});
