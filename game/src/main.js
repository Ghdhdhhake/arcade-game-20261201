// NEON BREACH — boot, main loop and the ?shot= screenshot scenes.
// Interactive play runs on requestAnimationFrame with a fixed-step
// accumulator; a ?shot= URL stages one deterministic scene instead and
// raises window.__shotReady when the frame is drawn.
import { STEP } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { World, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const world = new World(seed);
const sound = new Sound();
world.sound = sound;
const input = new Input(canvas);
input.onFirstGesture = () => sound.unlock();
const renderer = new Renderer(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

function announce(text) {
  if (status) status.textContent = text;
}

if (shotName) {
  // Screenshot mode: stage the scene, draw it, and signal the shot tool.
  stageShot(shotName, world);
  // A few render passes so glow and text settle, then flag readiness.
  for (let i = 0; i < 3; i += 1) renderer.draw(world);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  let lastAnnounced = '';

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;

    const direction = input.moveDirection();
    const mouseX = input.mouseActive ? input.mouseX : null;

    if (input.wasPressed('KeyP') && (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSE)) {
      world.screen = world.screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
    }
    if (input.wasPressed('KeyM')) {
      sound.unlock();
      announce(sound.toggleMute() ? 'Sound muted' : 'Sound on');
    }
    if (input.wasPressed('KeyR') && (world.screen === SCREEN_OVER || world.screen === SCREEN_PAUSE)) {
      world.startGame();
      announce('New game started');
    }
    const startPressed = input.wasPressed('Space') || input.wasPressed('MouseDown') || input.wasPressed('Enter');
    if (world.screen === SCREEN_TITLE && startPressed) {
      sound.unlock();
      world.startGame();
      announce('Game started. Break the wall!');
    } else if (world.screen === SCREEN_OVER && startPressed) {
      world.startGame();
      announce('New game started');
    }

    while (accumulator >= STEP) {
      accumulator -= STEP;
      const fire = input.wasPressed('Space') || input.wasPressed('MouseDown');
      world.step(STEP, direction, mouseX, fire);
    }
    input.endFrame();

    renderer.draw(world);
    const line = `Score ${world.score}, wave ${world.wave}, ${world.lives} lives, ${world.screen}`;
    if (line !== lastAnnounced) {
      lastAnnounced = line;
      announce(line);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
