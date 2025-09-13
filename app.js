// app.js - uses @ffmpeg/ffmpeg from CDN
import { createFFmpeg, fetchFile } from 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.11.1/dist/ffmpeg.min.js';

const startBtn = document.getElementById('startBtn');
const cancelBtn = document.getElementById('cancelBtn');
const videoInput = document.getElementById('videoFile');
const audioInput = document.getElementById('audioFile');
const speedSel = document.getElementById('speed');
const startTimeInput = document.getElementById('startTime');
const endTimeInput = document.getElementById('endTime');
const reverseCheckbox = document.getElementById('reverse');
const progressWrap = document.getElementById('progressWrap');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const logEl = document.getElementById('log');
const outputWrap = document.getElementById('output');
const resultVideo = document.getElementById('resultVideo');
const downloadLink = document.getElementById('downloadLink');

let ffmpeg = null;
let running = false;
let lastProgress = 0;

function log(...args){
  logEl.textContent += args.join(' ') + '\n';
  logEl.scrollTop = logEl.scrollHeight;
}

function showProgress(pct, text){
  progressWrap.classList.remove('hidden');
  progressBar.querySelector('::after');
  progressBar.style.setProperty('--w', `${pct*100}%`);
  // update pseudo by setting width on ::after is not possible here; update via style transform on element:
  progressBar.style.background = `linear-gradient(90deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.03) 100%)`;
  progressBar.innerHTML = `<div style="height:100%;width:${Math.round(pct*100)}%;background:linear-gradient(90deg,var(--accent),#7c3aed)"></div>`;
  progressText.textContent = text || `${Math.round(pct*100)}%`;
}

function hideProgress(){
  progressWrap.classList.add('hidden');
}

function buildAtempoChain(speed){
  // atempo supports 0.5-2.0. Chain values if necessary (e.g. 4.0 = 2.0*2.0)
  // Accept speed >0
  if (speed === 1) return null;
  const factors = [];
  let s = speed;
  // If slowing (s < 1) we need atempo between 0.5 and 2.0 as well.
  while (s < 0.5) {
    factors.push(0.5);
    s = s / 0.5;
  }
  while (s > 2.0) {
    factors.push(2.0);
    s = s / 2.0;
  }
  factors.push(parseFloat(s.toFixed(6)));
  return factors.map(f => `atempo=${f}`).join(',');
}

startBtn.addEventListener('click', async () => {
  if (running) return;
  if (!videoInput.files.length) {
    alert('Please pick a video file first.');
    return;
  }

  running = true;
  startBtn.disabled = true;
  cancelBtn.disabled = false;
  logEl.textContent = '';
  outputWrap.classList.add('hidden');

  const videoFile = videoInput.files[0];
  const audioFile = audioInput.files.length ? audioInput.files[0] : null;
  const speed = parseFloat(speedSel.value);
  const startTime = parseFloat(startTimeInput.value) || 0;
  const endTime = parseFloat(endTimeInput.value) || 0;
  const reverse = reverseCheckbox.checked;

  // lazy load ffmpeg
  if (!ffmpeg) {
    log('Loading ffmpeg.wasm (this may take a while)...');
    ffmpeg = createFFmpeg({
      log: true,
      corePath: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.11.1/dist/ffmpeg-core.js'
      // Note: corePath points to the ffmpeg-core JS which will load the .wasm automatically
    });

    ffmpeg.setProgress(({ ratio }) => {
      lastProgress = ratio;
      showProgress(ratio, `ffmpeg: ${(ratio * 100).toFixed(1)}%`);
    });

    try {
      await ffmpeg.load();
      log('ffmpeg loaded.');
    } catch (err) {
      log('Failed to load ffmpeg:', err.message || err);
      running = false;
      startBtn.disabled = false;
      cancelBtn.disabled = true;
      return;
    }
  }

  try {
    // Write input files to WASM FS
    const videoName = 'inputVideo' + getExt(videoFile.name);
    const outName = 'output.mp4';

    log(`Writing ${videoFile.name} -> ${videoName}`);
    ffmpeg.FS('writeFile', videoName, await fetchFile(videoFile));

    let audioName = null;
    if (audioFile) {
      audioName = 'inputAudio' + getExt(audioFile.name);
      log(`Writing ${audioFile.name} -> ${audioName}`);
      ffmpeg.FS('writeFile', audioName, await fetchFile(audioFile));
    }

    // Build ffmpeg args
    const args = [];

    // Input and trim
    args.push('-i', videoName);

    if (audioName) {
      args.push('-i', audioName);
    }

    // seeking/trim
    if (startTime > 0) {
      args.push('-ss', `${startTime}`);
    }

    if (endTime > 0 && endTime > startTime) {
      args.push('-to', `${endTime}`);
    }

    // Reverse handling: For safety we will branch: if reverse -> use filters reverse/areverse
    // Speed handling: use setpts for video and atempo chain for audio
    const vfParts = [];
    const afParts = [];

    // Speed for video: setpts=PTS/Speed (e.g. 2x speed -> setpts=PTS/2)
    if (speed !== 1) {
      const setpts = `setpts=${(1 / speed).toFixed(6)}*PTS`;
      vfParts.push(setpts);
    }

    if (reverse) {
      vfParts.push('reverse');
      afParts.push('areverse');
    }

    if (vfParts.length) {
      args.push('-vf', vfParts.join(','));
    }

    // Audio chain
    if (speed !== 1) {
      const atempoChain = buildAtempoChain(speed);
      if (atempoChain) afParts.push(atempoChain);
    }

    if (afParts.length) {
      args.push('-af', afParts.join(','));
    }

    // Map video and audio appropriately:
    // If external audio provided, map video from first input and audio from second input
    if (audioName) {
      args.push('-map', '0:v:0', '-map', '1:a:0', '-shortest');
    }

    // encoding options - keep it reasonably compatible
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-c:a', 'aac', '-b:a', '128k', outName);

    log('Running ffmpeg with args:', args.join(' '));
    await ffmpeg.run(...args);

    // Read result
    const data = ffmpeg.FS('readFile', outName);
    const blob = new Blob([data.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);

    resultVideo.src = url;
    downloadLink.href = url;
    downloadLink.download = 'ytp-deluxe-out.mp4';
    outputWrap.classList.remove('hidden');
    log('Done — result ready.');
  } catch (err) {
    log('Error during processing:', err.message || err);
  } finally {
    running = false;
    startBtn.disabled = false;
    cancelBtn.disabled = true;
    hideProgress();
  }
});

cancelBtn.addEventListener('click', () => {
  // ffmpeg.wasm does not currently expose an official cancel API.
  // We can set a flag or just reload the page to abort. For simplicity:
  if (!running) return;
  log('Cancel requested — reload the page to fully abort.');
  // A safe way to abort is to reload:
  location.reload();
});

function getExt(name){
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.substring(i);
}