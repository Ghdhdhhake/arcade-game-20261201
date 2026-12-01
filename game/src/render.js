// Canvas rendering: the neon look, the HUD and the title / pause /
// game-over screens. Reads the world, never mutates it.
import { BALL, BRICK, FIELD, GAME, HUD_HEIGHT, PADDLE } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const POWERUP_COLORS = {
  WIDE: '#38b6ff', MULTI: '#f9e04b', LASER: '#ff5d8f', SLOW: '#2ee6a8', LIFE: '#ff6b6b',
};
const POWERUP_LABELS = { WIDE: 'W', MULTI: 'M', LASER: 'L', SLOW: 'S', LIFE: '+' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(
      window.innerWidth / FIELD.width,
      window.innerHeight / FIELD.height,
    );
    const w = Math.floor(FIELD.width * scale);
    const h = Math.floor(FIELD.height * scale);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.floor(FIELD.width * dpr);
    this.canvas.height = Math.floor(FIELD.height * dpr);
    this.ctx.setTransform(this.canvas.width / FIELD.width, 0, 0, this.canvas.height / FIELD.height, 0, 0);
  }

  draw(world) {
    const ctx = this.ctx;
    // Backdrop: deep space with a violet gradient and drifting stars.
    const bg = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    bg.addColorStop(0, '#0b0620');
    bg.addColorStop(0.55, '#120a33');
    bg.addColorStop(1, '#05030f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of world.stars) {
      const alpha = 0.35 + 0.3 * Math.sin(star.twinkle);
      ctx.globalAlpha = Math.max(0.05, alpha);
      ctx.fillStyle = '#cfe6ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    this.drawBricks(ctx, world);
    this.drawPowerups(ctx, world);
    this.drawBolts(ctx, world);
    this.drawPaddle(ctx, world);
    this.drawBalls(ctx, world);
    this.drawParticles(ctx, world);
    this.drawHud(ctx, world);

    if (world.screen === SCREEN_TITLE) this.drawTitle(ctx, world);
    else if (world.screen === SCREEN_PAUSE) this.drawPause(ctx, world);
    else if (world.screen === SCREEN_OVER) this.drawGameOver(ctx, world);
    else if (world.banner && world.bannerUntil > world.time) this.drawBanner(ctx, world);
  }

  drawBricks(ctx, world) {
    for (const brick of world.bricks) {
      if (!brick.alive) continue;
      const glow = brick.flash > 0 ? 18 : 8;
      ctx.save();
      ctx.shadowColor = brick.color;
      ctx.shadowBlur = glow;
      ctx.fillStyle = brick.color;
      roundRect(ctx, brick.x, brick.y, brick.width, brick.height, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Glassy top highlight.
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      roundRect(ctx, brick.x + 2, brick.y + 2, brick.width - 4, 7, 3);
      ctx.fill();
      if (brick.maxHp >= 2) {
        ctx.fillStyle = brick.maxHp >= 3 ? '#3a2a00' : 'rgba(0,0,0,0.45)';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          brick.maxHp >= 3 ? '★' : String(brick.hp),
          brick.x + brick.width / 2, brick.y + brick.height / 2 + 1,
        );
      }
      ctx.restore();
    }
    // Danger row: a pulsing red line under the lowest bricks.
    const dangerY = BRICK.top + (BRICK.rows - BRICK.dangerRows) * (BRICK.height + BRICK.gap) - 8;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(world.time * 4);
    ctx.strokeStyle = '#ff3b5c';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(BRICK.left, dangerY);
    ctx.lineTo(FIELD.width - BRICK.left, dangerY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ff3b5c';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('DANGER ROW ×2', BRICK.left, dangerY - 4);
  }

  drawPaddle(ctx, world) {
    const p = world.paddle;
    const laserOn = world.laserUntil > world.time;
    ctx.save();
    ctx.shadowColor = laserOn ? '#ff5d8f' : '#38b6ff';
    ctx.shadowBlur = 14;
    const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.width, p.y);
    grad.addColorStop(0, '#38b6ff');
    grad.addColorStop(0.5, '#b678ff');
    grad.addColorStop(1, '#ff5d8f');
    ctx.fillStyle = grad;
    roundRect(ctx, p.x, p.y, p.width, p.height, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(ctx, p.x + 4, p.y + 2, p.width - 8, 4, 2);
    ctx.fill();
    if (laserOn) {
      ctx.fillStyle = '#ff5d8f';
      ctx.fillRect(p.x + 6, p.y - 8, 4, 8);
      ctx.fillRect(p.x + p.width - 10, p.y - 8, 4, 8);
    }
    ctx.restore();
  }

  drawBalls(ctx, world) {
    for (const ball of world.balls) {
      ctx.save();
      ctx.shadowColor = '#ffe66d';
      ctx.shadowBlur = 16;
      const grad = ctx.createRadialGradient(
        ball.x - 2, ball.y - 2, 1, ball.x, ball.y, ball.radius + 2,
      );
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#ffe66d');
      grad.addColorStop(1, '#ff9f43');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawBolts(ctx, world) {
    ctx.save();
    ctx.shadowColor = '#ff5d8f';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff8fb0';
    for (const bolt of world.bolts) {
      roundRect(ctx, bolt.x - 2, bolt.y, 4, bolt.height, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPowerups(ctx, world) {
    for (const power of world.powerups) {
      const color = POWERUP_COLORS[power.kind];
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = 'rgba(5,3,15,0.9)';
      roundRect(ctx, power.x, power.y, power.width, power.height, 8);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      roundRect(ctx, power.x, power.y, power.width, power.height, 8);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWERUP_LABELS[power.kind], power.x + power.width / 2, power.y + power.height / 2 + 0.5);
      ctx.restore();
    }
  }

  drawParticles(ctx, world) {
    for (const part of world.particles) {
      const alpha = Math.max(0, part.life / part.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (part.kind === 'text') {
        ctx.fillStyle = part.color;
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(part.text, part.x, part.y);
      } else {
        ctx.fillStyle = part.color;
        ctx.fillRect(part.x - part.size / 2, part.y - part.size / 2, part.size, part.size);
      }
      ctx.restore();
    }
  }

  /** The HUD: score across the top, lives in the top-left corner, wave top-right. */
  drawHud(ctx, world) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,15,0.55)';
    ctx.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    ctx.strokeStyle = 'rgba(120,100,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT - 0.5);
    ctx.lineTo(FIELD.width, HUD_HEIGHT - 0.5);
    ctx.stroke();

    // Lives: paddle icons in the top-left corner.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8f86c9';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('LIVES', 20, 18);
    for (let i = 0; i < GAME.maxLives; i += 1) {
      const x = 20 + i * 26;
      ctx.fillStyle = i < world.lives ? '#ff5d8f' : 'rgba(255,255,255,0.14)';
      roundRect(ctx, x, 28, 20, 8, 4);
      ctx.fill();
    }

    // Score, centred across the top.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8f86c9';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SCORE', FIELD.width / 2, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(String(world.score).padStart(6, '0'), FIELD.width / 2, 42);

    // Wave number, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8f86c9';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('WAVE', FIELD.width - 20, 18);
    ctx.fillStyle = '#2ee6a8';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(String(world.wave), FIELD.width - 20, 42);

    // Combo multiplier, under the score when it is paying.
    if (world.multiplier > 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f9e04b';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`COMBO ×${world.multiplier}`, FIELD.width / 2, HUD_HEIGHT + 14);
    }
    // Active power-up, bottom-left.
    if (world.lastPowerup && world.powerupUntil > world.time) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2ee6a8';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(world.lastPowerup, 20, FIELD.height - 16);
    }
    ctx.restore();
  }

  drawBanner(ctx, world) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (world.bannerUntil - world.time) * 2);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.shadowColor = '#b678ff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(world.banner, FIELD.width / 2, 320);
    ctx.restore();
  }

  overlay(ctx, alpha = 0.72) {
    ctx.fillStyle = `rgba(5,3,15,${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  drawTitle(ctx, world) {
    this.overlay(ctx, 0.45);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff5d8f';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('NEON BREACH', FIELD.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#b678ff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('BREAK THE WALL · CHASE THE COMBO · MIND THE DANGER ROW', FIELD.width / 2, 262);
    ctx.fillStyle = '#e8e4ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Move with ← → or the mouse · SPACE launches the ball and fires the laser', FIELD.width / 2, 330);
    ctx.fillText('Catch falling capsules: W wide paddle · M multi-ball · L laser · S slow ball · + extra life', FIELD.width / 2, 358);
    ctx.fillText('Bricks in the danger row pay double. Chain bricks without touching the paddle for a combo.', FIELD.width / 2, 386);
    ctx.fillStyle = '#f9e04b';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS SPACE OR CLICK TO PLAY', FIELD.width / 2, 452);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#8f86c9';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('3 lives · a bonus life every 10,000 points · P pauses · M mutes', FIELD.width / 2, 500);
    ctx.restore();
  }

  drawPause(ctx, world) {
    this.overlay(ctx, 0.6);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 300);
    ctx.fillStyle = '#8f86c9';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P to keep playing', FIELD.width / 2, 340);
    ctx.restore();
  }

  drawGameOver(ctx, world) {
    this.overlay(ctx, 0.72);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff3b5c';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ff5d8f';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('GAME OVER', FIELD.width / 2, 210);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8f86c9';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 268);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(String(world.score), FIELD.width / 2, 322);
    ctx.fillStyle = '#f9e04b';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`WAVE ${world.wave} REACHED · BEST COMBO ×${world.bestCombo}`, FIELD.width / 2, 368);
    ctx.fillStyle = '#e8e4ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('The wall held this time. Press R or click to breach it again.', FIELD.width / 2, 420);
    ctx.fillStyle = '#8f86c9';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('NEON BREACH — an original arcade game built for make.fun', FIELD.width / 2, 470);
    ctx.restore();
  }
}
