# Lab: weft Motifs

Prototype Motifs for a new example film: "every scale of nature is threads woven together". Not part of the Aurora Ridge exercise yet.

| Path | What it is |
| --- | --- |
| `weft-cosmos/` | Opening shot, 10 s, 1920×1080. Silver warp threads, then gold weft shuttling over and under them; the cloth winds into a spiral galaxy of ~14,000 thread-like trails; title fades in. three.js, opaque. |
| `weft-transition/` | 1.2 s transition for an overlay track over a cut: a sheet of woven threads sweeps across and unravels away. Canvas 2D, transparent. |
| `SPEC.md` | Plain-language visual spec of both, enough to rebuild them. |
| `harness/` | Headless renderer that drives a Motif with the app's own runtime (see its README). |
| `previews/` | H.264 previews rendered by the harness. |
| `stills/` | Key frames, 1280×720. |

Each Motif folder is a complete package: zip the folder (or its contents) and use **Import Motif**, or point `create_motif` at the folder. Both run offline: three.js 0.186.1 and its postprocessing addons are vendored in `weft-cosmos/vendor/` (MIT, `vendor/THREE-LICENSE.txt`), and the Cormorant Garamond Light faces in `weft-cosmos/assets/` are under the SIL Open Font License (`assets/OFL.txt`).

Previews were rendered on SwiftShader (no GPU), so they show the look but not the app's capture path; see "Not verified" in the harness README.
