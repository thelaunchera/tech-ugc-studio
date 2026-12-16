# Local AI release — V13

## MediaPipe Smart Cutout

The current private editor uses the pinned MediaPipe 0.10.21 SDK and MagicTouch v1. No external browser script, user-media transfer, account or paid resource. The published kit contains public model/runtime assets only.

From the repository root, the approved existing static deployment build may run:

```sh
node tools/prepare-local-ai-kit.mjs && node tools/verify-local-ai-kit.mjs
```

This generates `local-ai-kit/` with six expected runtime files, a versioned inventory, SHA-256 hashes, byte sizes and Apache 2.0 model license/notice. The verifier compares actual bytes. Each runtime file must fit the Cloudflare Pages 25 MiB single-file limit. Do not commit generated binaries. This command must be appended to the existing static hosting build if there is an existing command; do not replace unrelated build/deploy steps. Confirm the actual output directory first: it must include the generated directory at site root, `/local-ai-kit/`. Never change other brands, Worker secrets, domain routes, or storage resources.

Source: https://developers.cloudflare.com/pages/configuration/build-configuration/
Limits: https://developers.cloudflare.com/pages/platform/limits/
Model license reference: https://huggingface.co/litert-community/MediaPipe-InteractiveSegmenter-MagicTouch
Upstream model card: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MagicTouch.pdf

## Deployment acceptance

1. Existing Pages project and build configuration must be inspected by an authorized operator. No new workflow or project. Preserve current output and publishing rules.
2. Run the two commands above in the existing build. Check successful verification before deploy.
3. In the private editor, open IA local → Comprobar Smart Cutout. It checks manifest and asset availability, not actual inference.
4. On iPhone/iPad, choose a non-sensitive test photo, tap its foreground, export PNG, confirm transparency and original file preservation. If fails, retain existing color masks; no automatic CDN fallback.
5. Confirm no unexpected changes to public portfolio, auth or Worker. Roll back the existing Pages deployment if needed.

## Whisper — V12 browser beta

An independent same-origin kit uses Transformers.js 3.8.1, CPU/WASM (one thread) and Xenova/whisper-base multilingual q8 at revision fe2c6a2f96fa5e8e931a3fdd87914c3e2a7945ae. The build-only commands are:

```sh
node tools/prepare-local-whisper-kit.mjs && node tools/verify-local-whisper-kit.mjs
```

The decoder is approximately 53.7 MB, above the Pages 25 MiB asset limit. Model files are split into 16 MiB fragments; each fragment and the reconstructed file are verified by SHA-256. Runtime files must independently satisfy the hosting limit. Only public runtime/model files are generated. Never commit them, use owner media in CI, or publish QA audio. The model card identifies Apache-2.0 for the ONNX conversion; retain original Whisper MIT and SDK/runtime notices. Review redistribution notices before publishing. Sources:
- https://huggingface.co/Xenova/whisper-base/tree/fe2c6a2f96fa5e8e931a3fdd87914c3e2a7945ae/onnx
- https://huggingface.co/docs/transformers.js/v3.8.1/api/env
- https://developers.cloudflare.com/pages/platform/limits/

The private Studio selects English or Spanish, decodes the selected narration, resamples to mono 16 kHz, respects the source trim and timeline delay, and sends PCM only to a dedicated local worker. The worker permits same-origin model requests only and reconstructs virtual files from verified chunks. It has no remote inference fallback. Output segment timestamps become editable SRT. Word highlighting remains estimated within segments. Cancel or failure leaves existing captions intact. No model is loaded until requested. First-use network and device memory requirements are substantial; the model is not guaranteed to work on iPhone/Safari. Model download caching is left to normal browser HTTP caching; do not promise offline use.

QA must pass real recognition of locally generated synthetic speech in Chrome, not just mocked inference, before enabling the beta in a deployed kit. Test both languages and memory/timeout on physical iPhone/iPad before declaring device support. The existing Pages build may append both MediaPipe and Whisper preparation/verification commands only after authorized configuration inspection; no new project, routes, paid service or storage. Verify the published manifest and actual inference. Generated model and runtime assets are public, while the Studio and owner media remain private. A successful repository test is not a production deployment.

Smart Cutout is still-image or selected-frame segmentation, not continuous video segmentation.


## V13 combined static release and acceptance

After confirming the actual existing Pages build output, append one command to the existing build (do not replace its existing steps). For a root output, the exact command is:

```sh
node tools/build-local-ai-release.mjs .
```

For another existing output directory, pass that directory instead of ".". It must already contain the public site's index.html. The builder prepares both kits in an isolated temporary directory, verifies their contents, and only replaces the two generated model directories once both have passed. It does not deploy or alter Cloudflare configuration. The existing build must use Node 22 or compatible. No credentials or additional infrastructure are needed for the build itself.

After the existing production deployment, verify from the repository root:

```sh
node tools/check-live-local-ai-release.mjs
```

This checks the real domain's manifests and public asset HEAD responses. It never authenticates or uploads data. It is a hosting availability check, not an inference certification. If an HTML fallback is returned, do not mark the model installed. Actual tests of both models on physical iPhone and iPad are a separate release gate. The V13 CI branch generates both kits, tests English and Spanish recognition, checks SRT output, and decodes four aspect-ratio exports and one exported audio stream. No QA speech fixture is intended for production.

V13 releases decoded preview resources and the audio context before local Whisper inference, then restores preview after completion. This reduces simultaneous resource usage but does not establish a measured memory reduction or mobile compatibility.

### Spanish beta recognition acceptance
The pinned FLEURS es_419 recording 10931675615482490825 is evaluated against its independently published reference transcript, not the previous synthetic greeting. Reference: https://huggingface.co/buckets/hf-audio/asr_leaderboard_multilingual/tree/facebook-omniASR-CTC-1B-v2/MODEL_facebook-omniASR-CTC-1B-v2_DATASET_hf-audio-open-asr-leaderboard-multilingual-datasets_fleurs_es_test.jsonl . Report word error rate and require at most 50% for this single beta smoke fixture, a valid timed SRT and a recognized anchor word. This is a minimum functionality gate, not an accuracy benchmark or certification of production transcription quality. Spanish captions require manual review; the model is imperfect. Keep the English regression and export gates independent.

The Tiny model failed the unchanged Spanish WER gate at 53.3%. V13 now evaluates the larger multilingual Base q8 model in both languages with the same test fixtures and threshold. This is a candidate, not a verified improvement. The larger kit may increase download time and peak memory, especially on Safari; the 120 MiB total release bound and per-file chunk limits remain in force.
