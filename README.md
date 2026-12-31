# VTF Forge

VTF Forge is a local-first Valve Texture Format viewer that runs entirely in the browser. VTF files are read, parsed, and decoded on the device; they are never uploaded.

## Features

- Open multiple `.vtf` files with the file picker or drag and drop.
- Bounded Web Worker pool with a queued file-processing pipeline.
- Responsive gallery with thumbnail, name, dimensions, format, and file size.
- Thumbnails use a small high-resolution mipmap when available, the embedded DXT1 thumbnail as a fallback, or a downscaled image when necessary.
- Large preview with fit-to-screen, 100% zoom, wheel zoom, drag panning, mipmap selection, and RGBA/RGB/alpha-only views.
- Multi-frame VTFs play sequentially and include a play/pause control plus a frame scrubber.
- Checkerboard transparency background, previous/next navigation, Escape to close, and PNG export.
- Individual file removal and clearing the complete list.
- Corrupt or unsupported files report their own error without affecting other files.
- Supports VTF versions 7.0 through 7.5, including the 7.3+ resource table.
- Supports RGBA8888, BGRA8888, RGB888, BGR888, DXT1, DXT1 with one-bit alpha, DXT3, and DXT5.

Textures with multiple frames, cubemap faces, or volume slices display their first frame, face, and slice and show a notice.

## Development

```bash
pnpm install
pnpm dev
```

## Architecture

- `src/lib/vtf` contains framework-free VTF types, header/resource parsing, validated mip layout calculations, format definitions, and pixel decoders. Format metadata and decoder registration are centralized in `formats.ts` so future encoders can be added beside decoders.
- `src/lib/workers` contains the typed worker protocol, a priority queue/pool with cancellation, and the VTF worker. The discriminated-union protocol can be extended with conversion tasks.
- `src/lib/features/viewer` contains viewer state, viewport math, PNG export, and viewer components.
- `src/lib/components` contains reusable browser UI such as the global drop zone and file picker.
- `src/App.svelte` only composes the viewer feature.

## Privacy

File contents stay in the browser. The app does not include a server upload path, analytics, or external image-processing service.
