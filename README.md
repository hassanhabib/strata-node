# strata-node

Run the [Strata](https://github.com/Niko1221/Strata) mixture-of-experts inference engine from
Node.js.

> **Independent project.** strata-node is not made by, endorsed by or affiliated with the Strata
> project. "Strata" names the engine this package drives.

## Purpose

### Observation

Strata runs large mixture-of-experts models on GPUs that cannot hold them, by keeping the
most-used experts in VRAM and the rest in RAM. It ships as a native engine program per GPU
family (CUDA, HIP, SYCL, Metal) and has no library API: no C API, no shared library and no
bindings. A Node.js program, such as a desktop or command-line LLM host, cannot use it today
without reimplementing Strata's own Python server.

### Articulation

A Node.js program needs to start a Strata engine it was given, know when it is ready and how
much context it holds, send it a prompt as token ids, receive the tokens it generates as they
come, stop it mid-generation, and end it cleanly. It must be able to trust the engine binary it
downloaded before running it. Every failure must say what went wrong and whose fault it was:
the caller's input, the engine, or this package.

### Solutioning

The engine already speaks a line protocol on its standard input and output when started with
`--serve`: `READY`, `GEN`, `T`, `PP`, `DONE`, `ERR`, `STOP` and `QUIT`. strata-node starts the
engine as a supervised child process and speaks that protocol behind a small typed API. It
needs no native build step and has no runtime dependencies, so it runs wherever Node and the
engine run. Each wait is the caller's to set, because how long a model takes to load depends
on the model, the disk and the card.

## Models

- **Engine start**: the engine program, its arguments, and how long a start may take.
- **Generation request**: the prompt as token ids, how many tokens may follow, and sampling.
- **Engine event**: one line the engine wrote, read: a token, prompt progress, information,
  readiness, the end of a generation, an error, the end of the process, or silence.
- **Generation outcome**: what the engine reported when a generation ended.
- **Artifact check**: an engine archive and the digest it must match.

## Simulation

The caller starts an engine and waits for it to be ready. It asks for a generation and reads
tokens until the engine says it is done, stopping it early if the caller aborts or walks away.
It quits the engine when it is finished. Before any of that, it may check the engine archive it
downloaded against the digest its release lists.

## Install

```
npm i @hassanhabib/strata-node
```

Node 20 or later. No runtime dependencies and no native build step: the engine is the binary
Strata releases for each GPU family, so strata-node runs wherever Strata runs (Windows x64, Linux
x64 and arm64, macOS on Apple Silicon; CUDA, HIP, SYCL or Metal engines).

## Use

```ts
import { StrataClient } from "@hassanhabib/strata-node";

const strata = new StrataClient({ logger: console });

const ready = await strata.engines.startEngine({
  executablePath: "/opt/strata/strata",
  arguments: ["--native", "/models/qwen4-35b-a3b/pack", "--max-context", "32768"],
  errorLogPath: "/var/log/strata-engine.log",
});

console.log(ready.maxContext, ready.information);

const generation = strata.engines.generate(
  { tokenIds: promptTokenIds, maxNewTokens: 512, sampling: { temperature: 0.7, topP: 0.95 } },
  { signal: abortController.signal },
);

for (;;) {
  const next = await generation.next();

  if (next.done) {
    console.log(next.value.finishReason, next.value.generatedTokens);
    break;
  }

  process.stdout.write(detokenize(next.value));
}

await strata.engines.quitEngine();
```

`generateAll` returns every token id and the outcome at once. One client runs one engine; a host
that runs two engines makes two clients.

### Token ids in, token ids out

The engine reads and writes **token ids**, not text, and it does not apply a chat template. Encode
the prompt with the model's own tokenizer and chat template, and decode the ids it streams back.

### Stopping

An aborted signal, or leaving the generation before it is done, sends `STOP`. The engine ends
the request at its next boundary and strata-node reads it to the end of that request, so the next
request never sees an earlier one's lines. Requests on one engine run one at a time.

### Waits

Every wait is an option, and each default is the upstream server's own:

| Option | Default | What it bounds |
|---|---|---|
| `readinessWindowMilliseconds` | 15 min | A start with no sign of life. Every line the engine prints moves it. |
| `readinessCeilingMilliseconds` | 2 h | A whole start. |
| `silenceLimitMilliseconds` (per generation) | 5 min | A request with no line from the engine. |
| `quitWaitMilliseconds`, `terminateWaitMilliseconds`, `killWaitMilliseconds` | 20 s, 5 s, 20 s | Each step of `quitEngine`. |

## Getting the engine

Strata publishes ready-made engines per GPU family on its
[releases page](https://github.com/Niko1221/Strata/releases), with a `SHA256SUMS.txt`. Check an
archive before you unpack or run it:

```ts
await strata.artifacts.verifyArtifact({
  artifactPath: "/downloads/strata-linux-x86_64-cuda13.tar.gz",
  fileName: "strata-linux-x86_64-cuda13.tar.gz",
  checksumsText: await (await fetch(checksumsUrl)).text(),
});
```

A host that keeps its own manifest passes `expectedSha256` instead of `checksumsText`.

## Errors

Every failure leaves a client as one of three exceptions, each wrapping its cause in
`innerError`:

- `EngineClientValidationException` (and `ArtifactClientValidationException`): the input broke a
  rule, or the engine refused the request. Fix the input and try again.
- `EngineClientDependencyException` (and `ArtifactClientDependencyException`): the engine or the
  machine failed. The engine never got ready (`NotReadyEngineProcessingException`), failed
  fatally, ended, went silent, would not end, or the program could not be run.
- `EngineClientServiceException` (and `ArtifactClientServiceException`): a fault in strata-node.

## Version pinning

Strata's line protocol is internal to Strata and changes between engine builds. Each release of
strata-node names the Strata release it was written and tested against (`STRATA_UPSTREAM_TAG`,
`STRATA_UPSTREAM_COMMIT`). Pin an engine build, and move the pin deliberately with your tests.

## Not covered yet

- Strata's batch slots (several requests at once on one engine).
- Images, logprobs, hold budgets and conversation cache save and restore.
- Downloading engines. The host fetches the archive; strata-node checks it.

## Design

strata-node is built to [The Standard](https://github.com/hassanhabib/The-Standard), test first:

- **Brokers** wrap the child process, the clock, file hashing and logging, with no logic.
- **Foundation services** own the engine's line protocol (`EngineService`) and archive digests
  (`ArtifactService`), and validate every input.
- **A processing service** (`EngineProcessingService`) runs the life of one engine: start and
  READY, one generation at a time, stop and drain, and QUIT, then terminate, then kill.
- **Clients** (`StrataClient.engines`, `StrataClient.artifacts`) are the only public door.

Each layer turns its failures into its own validation, dependency and service exceptions.
Acceptance tests drive the real brokers against a stand-in engine that speaks Strata's protocol.

## License

MIT. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
