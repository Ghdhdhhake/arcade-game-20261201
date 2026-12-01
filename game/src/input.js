// Keyboard and mouse input, kept as plain state the world reads each step.
// Arrow keys / A D move the paddle, Space launches the ball and fires the
// laser, P pauses, R restarts, M mutes. The mouse steers the paddle directly.
import { FIELD } from './config.js';

export const KEY_LEFT = 'left';
export const KEY_RIGHT = 'right';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed by the world
    this.mouseX = null; // canvas-space x the mouse last pointed at, or null
    this.mouseActive = false;
    this.canvas = canvas;
    this.onFirstGesture = null; // called once, to unlock audio

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      this.unlockAudio();
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * FIELD.width;
      this.mouseActive = true;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * FIELD.width;
      this.mouseActive = true;
      this.pressed.add('MouseDown');
      this.unlockAudio();
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  unlockAudio() {
    if (this.onFirstGesture !== null) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  /** -1, 0 or 1 from the keys held this frame. */
  moveDirection() {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    if (left && !right) return -1;
    if (right && !left) return 1;
    return 0;
  }

  /** True once when the code was pressed since the last call. */
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }
}
