# Third-party notices

This package contains no code from Strata. It starts a Strata engine binary that the host
supplies and speaks that engine's line protocol, which was read from Strata's own server
(`terminal/serve/server.py`) at the commit named in `src/Version.ts`.

A host that ships a Strata engine binary alongside this package must ship the notices that
come with that binary:

- **Strata**, MIT License, Copyright (c) 2026 Niko1221 and the Strata contributors.
  https://github.com/Niko1221/Strata/blob/main/LICENSE
- The licenses and notices under Strata's `engine/third_party/` (ggml from llama.cpp, MIT;
  sfnx, MIT; gufo and libstrix attributions, MIT; zstd and stb under their own terms).

Model files are not part of Strata or of this package. Each model's own license applies to it.
