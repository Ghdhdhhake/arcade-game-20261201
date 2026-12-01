// The game world: paddle, balls, bricks, power-ups, particles and scoring.
// Pure simulation — `step(dt, move, fire)` advances it one fixed step, and
// `render` draws whatever state it holds. No DOM or canvas calls in here.
import { BALL, BRICK, FIELD, GAME, HUD_HEIGHT, PADDLE, POWERUP, STEP } from './config.js';
import { makeRng, pickWeighted, shuffle } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1 << 0;
export const EVENT_WAVE_CLEAR = 1 << 1;
export const EVENT_LIFE_LOST = 1 << 2;
export const EVENT_LIFE_GAINED = 1 << 3;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const BRICK_COLORS = ['#ff5d8f', '#ff9f43', '#f9e04b', '#2ee6a8', '#38b6ff', '#b678ff'];
const POWERUP_STYLE = {
  WIDE: { label: 'W', color: '#38b6ff', name: 'WIDE PADDLE' },
  MULTI: { label: 'M', color: '#f9e04b', name: 'MULTI BALL' },
  LASER: { label: 'L', color: '#ff5d8f', name: 'LASER' },
  SLOW: { label: 'S', color: '#2ee6a8', name: 'SLOW BALL' },
  LIFE: { label: '+', color: '#ff6b6b', name: 'EXTRA LIFE' },
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** One brick: `hp` 1 (normal), 2 (armoured) or 3 (golden, worth big points). */
function makeBrick(x, y, row, col, hp, points) {
  return {
    x, y, row, col, hp, maxHp: hp, points,
    width: BRICK.width, height: BRICK.height,
    alive: true, flash: 0,
    color: hp >= 3 ? '#ffd700' : BRICK_COLORS[row % BRICK_COLORS.length],
    danger: row >= BRICK.rows - BRICK.dangerRows,
  };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.sound = null; // set by main.js; world only calls its methods
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    this.score = 0;
    this.best = 0;
    this.lives = GAME.startLives;
    this.wave = 1;
    this.combo = 0;
    this.bestCombo = 0;
    this.multiplier = 1;
    this.screen = SCREEN_TITLE;
    this.time = 0;
    this.banner = '';
    this.bannerUntil = 0;
    this.lastPowerup = '';
    this.powerupUntil = 0;
    this.nextLifeAt = GAME.lifeBonusEvery;
    this.serveTimer = 0;
    this.wideUntil = 0;
    this.laserUntil = 0;
    this.slowUntil = 0;
    this.laserCooldown = 0;
    this.balls = [];
    this.bricks = [];
    this.powerups = [];
    this.particles = [];
    this.bolts = [];
    this.stars = [];
    for (let i = 0; i < 90; i += 1) {
      this.stars.push({
        x: this.rng() * FIELD.width,
        y: this.rng() * FIELD.height,
        size: 1 + this.rng() * 2,
        speed: 6 + this.rng() * 22,
        twinkle: this.rng() * Math.PI * 2,
      });
    }
    this.paddle = {
      x: (FIELD.width - PADDLE.width) / 2,
      width: PADDLE.width,
      y: PADDLE.y,
      height: PADDLE.height,
      targetX: null,
    };
    this.buildWave(1);
    this.serveBall();
  }

  /** Lay out one wave's bricks. Higher waves add armoured and golden bricks. */
  buildWave(wave) {
    this.bricks = [];
    const rng = this.rng;
    const armoured = Math.min(2 + wave, 14);
    const golden = Math.min(1 + Math.floor(wave / 2), 5);
    const cells = [];
    for (let row = 0; row < BRICK.rows; row += 1) {
      for (let col = 0; col < BRICK.cols; col += 1) cells.push({ row, col });
    }
    const shuffled = shuffle(rng, cells);
    const specials = new Map();
    for (let i = 0; i < armoured && i < shuffled.length; i += 1) {
      specials.set(`${shuffled[i].row},${shuffled[i].col}`, 2);
    }
    for (let i = 0; i < golden; i += 1) {
      const cell = shuffled[armoured + i];
      if (cell) specials.set(`${cell.row},${cell.col}`, 3);
    }
    // Wave 3+ leaves a gap pattern so the ball can slip through the wall.
    const gapCol = wave >= 3 ? Math.floor(rng() * BRICK.cols) : -1;
    for (const { row, col } of cells) {
      if (col === gapCol && row >= 2) continue;
      const hp = specials.get(`${row},${col}`) || 1;
      const base = BRICK.rowPoints[row];
      const points = hp === 3 ? 250 : hp === 2 ? base * 2 : base;
      this.bricks.push(makeBrick(
        BRICK.left + col * (BRICK.width + BRICK.gap),
        BRICK.top + row * (BRICK.height + BRICK.gap),
        row, col, hp, points,
      ));
    }
  }

  ballSpeed() {
    const speed = BALL.baseSpeed + (this.wave - 1) * BALL.speedPerWave;
    return Math.min(BALL.maxSpeed, this.slowUntil > this.time ? speed * 0.62 : speed);
  }

  serveBall() {
    const ball = {
      x: this.paddle.x + this.paddle.width / 2,
      y: this.paddle.y - BALL.radius - 1,
      vx: 0, vy: 0,
      radius: BALL.radius,
      served: false,
    };
    this.balls = [ball];
    this.serveTimer = GAME.serveSeconds;
  }

  launchBall() {
    const speed = this.ballSpeed();
    for (const ball of this.balls) {
      if (ball.served) continue;
      const angle = BALL.launchAngle + (this.rng() - 0.5) * 0.5;
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      ball.served = true;
    }
  }

  startGame() {
    this.reset();
    this.screen = SCREEN_PLAY;
    this.banner = 'WAVE 1 — BREACH THE WALL';
    this.bannerUntil = this.time + 2.2;
  }

  nextWave() {
    this.wave += 1;
    this.score += GAME.waveClearBonus;
    this.buildWave(this.wave);
    this.serveBall();
    this.banner = `WAVE ${this.wave} — FASTER. RICHER.`;
    this.bannerUntil = this.time + 2.2;
    this.combo = 0;
    this.multiplier = 1;
    if (this.sound) this.sound.waveClear();
  }

  addScore(points, x, y) {
    const gained = points * this.multiplier;
    this.score += gained;
    if (this.score >= this.nextLifeAt && this.lives < GAME.maxLives) {
      this.lives += 1;
      this.nextLifeAt += GAME.lifeBonusEvery;
      this.banner = 'BONUS LIFE!';
      this.bannerUntil = this.time + 1.6;
      return EVENT_LIFE_GAINED;
    }
    this.spawnText(x, y, `+${gained}`, '#f9e04b');
    return EVENT_NONE;
  }

  spawnText(x, y, text, color) {
    this.particles.push({ kind: 'text', x, y, text, color, life: 0.9, maxLife: 0.9, vx: 0, vy: -46 });
  }

  spawnSparks(x, y, color, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = 60 + this.rng() * 220;
      this.particles.push({
        kind: 'spark', x, y, color,
        life: 0.35 + this.rng() * 0.4, maxLife: 0.75,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 2 + this.rng() * 3,
      });
    }
  }

  dropPowerup(x, y) {
    if (this.rng() > POWERUP.dropChance) return;
    const weights = [3, 3, 2.5, 2, this.lives < GAME.maxLives ? 0.8 : 0];
    const kind = pickWeighted(this.rng, POWERUP.kinds, weights);
    this.powerups.push({ x, y, kind, vy: POWERUP.fallSpeed, width: 30, height: 16 });
  }

  applyPowerup(kind) {
    const style = POWERUP_STYLE[kind];
    this.lastPowerup = style.name;
    this.powerupUntil = this.time + 2;
    if (kind === 'WIDE') {
      this.wideUntil = this.time + PADDLE.wideSeconds;
      this.paddle.width = PADDLE.wideWidth;
    } else if (kind === 'MULTI') {
      const served = this.balls.filter((b) => b.served);
      const source = served[0] || this.balls[0];
      if (source && source.served) {
        for (const offset of [-0.5, 0.5]) {
          const speed = this.ballSpeed();
          const angle = Math.atan2(source.vy, source.vx) + offset;
          this.balls.push({
            x: source.x, y: source.y, vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed, radius: BALL.radius, served: true,
          });
        }
      }
    } else if (kind === 'LASER') {
      this.laserUntil = this.time + POWERUP.laserSeconds;
    } else if (kind === 'SLOW') {
      this.slowUntil = this.time + POWERUP.slowSeconds;
    } else if (kind === 'LIFE') {
      if (this.lives < GAME.maxLives) this.lives += 1;
      else this.score += 500;
    }
    if (this.sound) this.sound.powerup();
  }

  fireLaser() {
    if (this.laserUntil <= this.time || this.laserCooldown > 0) return;
    this.laserCooldown = 0.28;
    const speed = 780;
    for (const dx of [-14, 14]) {
      this.bolts.push({
        x: this.paddle.x + this.paddle.width / 2 + dx,
        y: this.paddle.y - 6, vy: -speed, width: 4, height: 16,
      });
    }
    if (this.sound) this.sound.laser();
  }

  /** Move the paddle: keyboard direction, or a mouse target x. */
  movePaddle(dt, direction, mouseX) {
    const paddle = this.paddle;
    if (mouseX !== null && mouseX !== undefined) {
      const target = clamp(mouseX - paddle.width / 2, 0, FIELD.width - paddle.width);
      const maxStep = PADDLE.speed * dt * 1.6;
      paddle.x += clamp(target - paddle.x, -maxStep, maxStep);
    } else if (direction !== 0) {
      paddle.x = clamp(paddle.x + direction * PADDLE.speed * dt, 0, FIELD.width - paddle.width);
    }
    if (this.wideUntil <= this.time && paddle.width !== PADDLE.width) {
      paddle.width = PADDLE.width;
      paddle.x = clamp(paddle.x, 0, FIELD.width - paddle.width);
    }
  }

  hitBrick(brick) {
    brick.hp -= 1;
    brick.flash = 0.12;
    if (brick.hp > 0) {
      if (this.sound) this.sound.brick();
      return EVENT_NONE;
    }
    brick.alive = false;
    const cx = brick.x + brick.width / 2;
    const cy = brick.y + brick.height / 2;
    this.spawnSparks(cx, cy, brick.color, brick.maxHp >= 3 ? 18 : 10);
    if (brick.maxHp >= 3 && this.sound) this.sound.golden();
    else if (this.sound) this.sound.brick();
    // Combo: each brick without touching the paddle raises the multiplier.
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.multiplier = Math.min(GAME.comboCap, 1 + Math.floor(this.combo / 4));
    let event = this.addScore(brick.points * (brick.danger ? 2 : 1), cx, cy);
    this.dropPowerup(cx, cy);
    if (this.bricks.every((b) => !b.alive)) event |= EVENT_WAVE_CLEAR;
    return event;
  }

  stepBall(ball, dt) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Walls.
    if (ball.x - ball.radius < 0) { ball.x = ball.radius; ball.vx = Math.abs(ball.vx); }
    if (ball.x + ball.radius > FIELD.width) { ball.x = FIELD.width - ball.radius; ball.vx = -Math.abs(ball.vx); }
    if (ball.y - ball.radius < HUD_HEIGHT) { ball.y = HUD_HEIGHT + ball.radius; ball.vy = Math.abs(ball.vy); }
    // Paddle.
    const p = this.paddle;
    if (ball.vy > 0 && ball.y + ball.radius >= p.y && ball.y - ball.radius < p.y + p.height
      && ball.x >= p.x - ball.radius && ball.x <= p.x + p.width + ball.radius) {
      const offset = clamp((ball.x - (p.x + p.width / 2)) / (p.width / 2), -1, 1);
      const speed = Math.hypot(ball.vx, ball.vy);
      const angle = -Math.PI / 2 + offset * (Math.PI / 3);
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      ball.y = p.y - ball.radius - 0.5;
      this.combo = 0;
      this.multiplier = 1;
      if (this.sound) this.sound.paddle();
    }
    // Bricks: circle vs rect, bounce off the shallowest side.
    for (const brick of this.bricks) {
      if (!brick.alive) continue;
      const nearestX = clamp(ball.x, brick.x, brick.x + brick.width);
      const nearestY = clamp(ball.y, brick.y, brick.y + brick.height);
      const dx = ball.x - nearestX;
      const dy = ball.y - nearestY;
      if (dx * dx + dy * dy > ball.radius * ball.radius) continue;
      const overlapX = ball.radius - Math.abs(dx);
      const overlapY = ball.radius - Math.abs(dy);
      if (overlapX < overlapY) {
        ball.vx = dx > 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
        ball.x += dx > 0 ? overlapX : -overlapX;
      } else {
        ball.vy = dy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
        ball.y += dy > 0 ? overlapY : -overlapY;
      }
      this.hitBrick(brick);
      break; // one brick per step keeps the bounce honest
    }
  }

  /**
   * Advance the world one fixed step. `direction` is -1/0/1, `mouseX` a canvas
   * x or null, `fire` true on a Space/click edge. Returns an event bitmask.
   */
  step(dt, direction, mouseX, fire) {
    this.time += dt;
    let event = EVENT_NONE;
    if (this.screen !== SCREEN_PLAY) return event;

    this.movePaddle(dt, direction, mouseX);
    if (this.laserCooldown > 0) this.laserCooldown -= dt;
    if (fire) {
      if (this.balls.some((b) => !b.served)) this.launchBall();
      else this.fireLaser();
    }
    if (this.serveTimer > 0) {
      this.serveTimer -= dt;
      const ball = this.balls[0];
      if (ball && !ball.served) {
        ball.x = this.paddle.x + this.paddle.width / 2;
        ball.y = this.paddle.y - BALL.radius - 1;
      }
      if (this.serveTimer <= 0) this.launchBall();
    }

    for (const ball of this.balls) {
      if (!ball.served) continue;
      // Sub-step fast balls so they cannot tunnel through a brick.
      const sub = Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / (BRICK.height / 2));
      for (let i = 0; i < sub; i += 1) {
        this.stepBall(ball, dt / sub);
        if (this.bricks.every((b) => !b.alive)) break;
      }
    }
    // Balls that fell below the field are gone.
    this.balls = this.balls.filter((b) => b.y - b.radius < FIELD.height + 40);
    if (this.balls.length === 0) {
      this.lives -= 1;
      event |= EVENT_LIFE_LOST;
      if (this.sound) this.sound.loseLife();
      this.combo = 0;
      this.multiplier = 1;
      if (this.lives <= 0) {
        this.screen = SCREEN_OVER;
        this.best = Math.max(this.best, this.score);
        if (this.sound) this.sound.gameOver();
        return event | EVENT_OVER;
      }
      this.serveBall();
    }

    // Laser bolts.
    for (const bolt of this.bolts) {
      bolt.y += bolt.vy * dt;
      for (const brick of this.bricks) {
        if (!brick.alive) continue;
        if (bolt.x >= brick.x && bolt.x <= brick.x + brick.width
          && bolt.y >= brick.y && bolt.y <= brick.y + brick.height) {
          bolt.y = -100;
          this.hitBrick(brick);
          break;
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.y > HUD_HEIGHT - 20);

    // Falling power-ups.
    for (const power of this.powerups) {
      power.y += power.vy * dt;
      const p = this.paddle;
      if (power.y + power.height >= p.y && power.y <= p.y + p.height
        && power.x + power.width >= p.x && power.x <= p.x + p.width) {
        power.y = FIELD.height + 100;
        this.applyPowerup(power.kind);
      }
    }
    this.powerups = this.powerups.filter((p) => p.y < FIELD.height + 20);

    // Particles and starfield.
    for (const part of this.particles) {
      part.life -= dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const brick of this.bricks) if (brick.flash > 0) brick.flash -= dt;
    for (const star of this.stars) {
      star.y += star.speed * dt;
      star.twinkle += dt * 2;
      if (star.y > FIELD.height) {
        star.y = 0;
        star.x = this.rng() * FIELD.width;
      }
    }

    if (this.bricks.every((b) => !b.alive)) {
      event |= EVENT_WAVE_CLEAR;
      this.nextWave();
    }
    return event;
  }
}
