# YTP Deluxe Video Generator (ffmpeg.wasm)

A small static web app that runs ffmpeg.wasm in the browser to perform quick "YTP-style" edits:
- Trim a video
- Change speed (video + audio)
- Reverse video and audio
- Replace audio track with a separate file
- Download the result

This project is designed to be hosted on GitHub Pages.

## Files included
- `index.html` — UI + module entry
- `styles.css` — styling
- `app.js` — core logic; loads ffmpeg.wasm from CDN, writes files to the in-memory FS, runs ffmpeg commands, returns a downloadable file
- `README.md` — this file

## How to use locally
1. Clone the repository.
2. Serve the directory using a static server (some browsers block WASM from file://). Example:
   - `npx http-server .` (install http-server globally or use npx)
   - or use `python -m http.server 8080`
3. Open `http://localhost:8080` in your browser.
4. Choose a video file, optional audio file, set options, and click "Generate Video".
   - Note: Loading ffmpeg.wasm from CDN takes time on first load.

## GitHub Pages deployment
1. Push this repository to GitHub (e.g., `MoodyStars/YTP-Deluxe-Video-Generator`).
2. In the repository Settings → Pages, set Source to the main branch (root).
3. Wait a minute and open `https://<your-user>.github.io/<repo>/`.

Notes:
- The app loads ffmpeg-core from jsDelivr CDN. If you want to self-host the wasm artifacts for faster/guaranteed loading, download the ffmpeg-core files and update the `corePath` in `app.js` before deployment.
- If your repo uses a custom domain or path, make sure the `corePath` is reachable from that domain.

## Customization ideas
- Add an overlay image (logo) by writing the image to FS and passing additional `-i overlay.png -filter_complex "overlay=10:10"`.
- Add text overlays (requires the build to support drawtext and freetype).
- Add presets for classic YTP effects (stutter, staccato, abrupt cuts) by running several consecutive ffmpeg runs and concatenating.

## Limitations and caveats
- The ffmpeg.wasm build has limitations compared to full native ffmpeg (available codecs/filters are determined by the build).
- Processing in the browser uses CPU and may be slow or memory-heavy for large videos.
- Browser support: modern browsers that support WebAssembly are required.

## License
This project is free to use and adapt. Add a license file if you need one.

Enjoy — tweak the ffmpeg args in `app.js` to add more YTP magic!