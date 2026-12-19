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

## License

MIT. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
