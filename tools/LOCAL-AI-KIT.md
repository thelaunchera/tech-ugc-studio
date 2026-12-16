# Local AI release — V11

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

## Whisper

Multilingual Whisper tiny is the candidate, not installed. The quantized merged ONNX decoder is about 30.7 MB and exceeds the Pages 25 MiB single-file limit. Browser-only evaluation must first verify chunked local loading, pinned licenses/hashes, runtime and memory on Safari; do not provision new storage or silently use a remote transcription service. Existing approximate script alignment and SRT import/export remain available. Source: https://huggingface.co/onnx-community/whisper-tiny/tree/main/onnx

Smart Cutout is still-image or selected-frame segmentation, not continuous video segmentation.
