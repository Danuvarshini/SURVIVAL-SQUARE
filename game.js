(() => {
  "use strict";

  const ARENA_SIZE = 600;
  const GRID_STEP = 40;
  const STORAGE_KEY = "survival_square_best_v1";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    score: document.getElementById("scoreValue"),
    best: document.getElementById("bestValue"),
    time: document.getElementById("timeValue"),
    hp: document.getElementById("hpValue"),
    status: document.getElementById("statusPill"),
    overlay: document.getElementById("overlay"),
    menuPanel: document.getElementById("menuPanel"),
    pausePanel: document.getElementById("pausePanel"),
    gameOverPanel: document.getElementById("gameOverPanel"),
    finalScore: document.getElementById("finalScore"),
    finalTime: document.getElementById("finalTime"),
    finalBest: document.getElementById("finalBest"),
    startBtn: document.getElementById("startBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    pauseRestartBtn: document.getElementById("pauseRestartBtn"),
    restartBtn: document.getElementById("restartBtn"),
  };

  const keys = new Set();
  const pointer = {
    active: false,
    x: ARENA_SIZE / 2,
    y: ARENA_SIZE / 2,
  };

  const state = {
    mode: "menu", // "menu" | "playing" | "paused" | "gameover"
    score: 0,
    best: Number(localStorage.getItem(STORAGE_KEY) || 0),
    elapsed: 0,
    spawnTimer: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    player: createPlayer(),
    enemies: [],
    particles: [],
  };

  function createPlayer() {
    return {
      x: ARENA_SIZE / 2,
      y: ARENA_SIZE / 2,
      size: 24,
      speed: 280,
      hp: 3,
      maxHp: 3,
      invuln: 0,
    };
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(ARENA_SIZE * dpr);
    canvas.height = Math.round(ARENA_SIZE * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setMode(nextMode) {
    state.mode = nextMode;

    ui.menuPanel.classList.toggle("hidden", nextMode !== "menu");
    ui.pausePanel.classList.toggle("hidden", nextMode !== "paused");
    ui.gameOverPanel.classList.toggle("hidden", nextMode !== "gameover");
    ui.overlay.classList.toggle("hidden", nextMode === "playing");

    ui.status.className = "status-pill";
    if (nextMode === "menu") {
      ui.status.textContent = "READY";
    } else if (nextMode === "playing") {
      ui.status.textContent = "LIVE";
    } else if (nextMode === "paused") {
      ui.status.textContent = "PAUSED";
      ui.status.classList.add("paused");
    } else if (nextMode === "gameover") {
      ui.status.textContent = "GAME OVER";
      ui.status.classList.add("gameover");
    }
  }

  function resetGame() {
    state.score = 0;
    state.elapsed = 0;
    state.spawnTimer = 0.65;
    state.shakeTime = 0;
    state.shakeMagnitude = 0;
    state.player = createPlayer();
    state.enemies = [];
    state.particles = [];
    syncHud();
    setMode("playing");
  }

  function syncHud() {
    ui.score.textContent = Math.floor(state.score);
    ui.best.textContent = Math.floor(state.best);
    ui.time.textContent = `${state.elapsed.toFixed(1)}s`;
    const filled = "♥".repeat(Math.max(0, state.player.hp));
    const empty = "♡".repeat(Math.max(0, state.player.maxHp - state.player.hp));
    ui.hp.textContent = filled + empty;
  }

  function spawnEnemy() {
    const edge = Math.floor(Math.random() * 4);
    const pad = 22;
    let x = 0;
    let y = 0;

    if (edge === 0) {
      x = Math.random() * ARENA_SIZE;
      y = -pad;
    } else if (edge === 1) {
      x = ARENA_SIZE + pad;
      y = Math.random() * ARENA_SIZE;
    } else if (edge === 2) {
      x = Math.random() * ARENA_SIZE;
      y = ARENA_SIZE + pad;
    } else {
      x = -pad;
      y = Math.random() * ARENA_SIZE;
    }

    const isFast = Math.random() < Math.min(0.42, 0.12 + state.elapsed * 0.008);
    const size = isFast ? 16 : 22;
    const baseSpeed = isFast ? 145 : 95;
    const speed = baseSpeed + Math.min(130, state.elapsed * 2.4);

    state.enemies.push({
      x,
      y,
      size,
      speed,
      type: isFast ? "diamond" : "square",
      color: isFast ? "#fbbf24" : "#fb7185",
    });
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 70 + Math.random() * 170;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
      });
    }
  }

  function triggerShake(magnitude, duration) {
    state.shakeMagnitude = Math.max(state.shakeMagnitude, magnitude);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function update(dt) {
    if (state.mode !== "playing") return;

    state.elapsed += dt;
    state.score += dt * 10;

    // Player movement
    const p = state.player;
    let dx = 0;
    let dy = 0;

    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      p.x += (dx / len) * p.speed * dt;
      p.y += (dy / len) * p.speed * dt;
    } else if (pointer.active) {
      const toX = pointer.x - p.x;
      const toY = pointer.y - p.y;
      const dist = Math.hypot(toX, toY);
      if (dist > 4) {
        const step = Math.min(dist, p.speed * dt);
        p.x += (toX / dist) * step;
        p.y += (toY / dist) * step;
      }
    }

    const half = p.size / 2;
    const margin = 10;
    p.x = Math.max(margin + half, Math.min(ARENA_SIZE - margin - half, p.x));
    p.y = Math.max(margin + half, Math.min(ARENA_SIZE - margin - half, p.y));

    if (p.invuln > 0) p.invuln -= dt;

    // Spawning
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      const interval = Math.max(0.32, 1.05 - state.elapsed * 0.015);
      state.spawnTimer = interval;
    }

    // Enemies update & collision
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      const vx = p.x - e.x;
      const vy = p.y - e.y;
      const dist = Math.hypot(vx, vy) || 1;
      e.x += (vx / dist) * e.speed * dt;
      e.y += (vy / dist) * e.speed * dt;

      const hitDist = (p.size + e.size) * 0.42;
      if (dist < hitDist) {
        state.enemies.splice(i, 1);
        spawnParticles(e.x, e.y, e.color, 14);

        if (p.invuln <= 0) {
          p.hp -= 1;
          p.invuln = 1.0;
          triggerShake(9, 0.25);

          if (p.hp <= 0) {
            if (state.score > state.best) {
              state.best = Math.floor(state.score);
              localStorage.setItem(STORAGE_KEY, String(state.best));
            }
            ui.finalScore.textContent = Math.floor(state.score);
            ui.finalTime.textContent = `${state.elapsed.toFixed(1)}s`;
            ui.finalBest.textContent = Math.floor(state.best);
            syncHud();
            setMode("gameover");
            return;
          }
        }
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    // Camera shake decay
    if (state.shakeTime > 0) {
      state.shakeTime -= dt;
      if (state.shakeTime <= 0) {
        state.shakeMagnitude = 0;
      }
    }

    syncHud();
  }

  function drawArena() {
    ctx.fillStyle = "#0a101d";
    ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);

    // Subtle arcade grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = GRID_STEP; x < ARENA_SIZE; x += GRID_STEP) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_SIZE);
    }
    for (let y = GRID_STEP; y < ARENA_SIZE; y += GRID_STEP) {
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_SIZE, y);
    }
    ctx.stroke();

    // Inner boundary frame
    const pad = 10;
    ctx.strokeStyle = "rgba(34, 211, 238, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, ARENA_SIZE - pad * 2, ARENA_SIZE - pad * 2);

    // Corner brackets
    const b = 18;
    ctx.strokeStyle = "rgba(34, 211, 238, 0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + b);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + b, pad);
    // Top-right
    ctx.moveTo(ARENA_SIZE - pad - b, pad);
    ctx.lineTo(ARENA_SIZE - pad, pad);
    ctx.lineTo(ARENA_SIZE - pad, pad + b);
    // Bottom-right
    ctx.moveTo(ARENA_SIZE - pad, ARENA_SIZE - pad - b);
    ctx.lineTo(ARENA_SIZE - pad, ARENA_SIZE - pad);
    ctx.lineTo(ARENA_SIZE - pad - b, ARENA_SIZE - pad);
    // Bottom-left
    ctx.moveTo(pad + b, ARENA_SIZE - pad);
    ctx.lineTo(pad, ARENA_SIZE - pad);
    ctx.lineTo(pad, ARENA_SIZE - pad - b);
    ctx.stroke();
  }

  function drawPlayer() {
    const p = state.player;
    const blinking = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
    if (blinking) return;

    const half = p.size / 2;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.shadowColor = "rgba(34, 211, 238, 0.65)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(-half, -half, p.size, p.size);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#cffafe";
    ctx.lineWidth = 2;
    ctx.strokeRect(-half + 1, -half + 1, p.size - 2, p.size - 2);
    ctx.restore();
  }

  function drawEnemies() {
    for (const e of state.enemies) {
      const half = e.size / 2;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = e.color;
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 10;

      if (e.type === "diamond") {
        ctx.rotate(Math.PI / 4);
      }

      ctx.fillRect(-half, -half, e.size, e.size);
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (state.shakeTime > 0 && state.shakeMagnitude > 0) {
      const ox = (Math.random() * 2 - 1) * state.shakeMagnitude;
      const oy = (Math.random() * 2 - 1) * state.shakeMagnitude;
      ctx.translate(ox, oy);
    }

    drawArena();
    drawParticles();
    drawEnemies();
    drawPlayer();

    ctx.restore();
  }

  // Input listeners
  window.addEventListener("keydown", (event) => {
    const { code } = event;
    if (
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight" ||
      code === "Space"
    ) {
      event.preventDefault();
    }

    keys.add(code);

    if (code === "KeyP" || code === "Escape") {
      if (state.mode === "playing") setMode("paused");
      else if (state.mode === "paused") setMode("playing");
    } else if (code === "KeyR") {
      if (state.mode === "playing" || state.mode === "paused" || state.mode === "gameover") {
        resetGame();
      }
    } else if ((code === "Enter" || code === "Space") && state.mode === "menu") {
      resetGame();
    } else if ((code === "Enter" || code === "Space") && state.mode === "gameover") {
      resetGame();
    }
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  function updatePointerFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = ARENA_SIZE / rect.width;
    const scaleY = ARENA_SIZE / rect.height;
    pointer.x = (event.clientX - rect.left) * scaleX;
    pointer.y = (event.clientY - rect.top) * scaleY;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (state.mode !== "playing") return;
    pointer.active = true;
    updatePointerFromEvent(event);
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!pointer.active || state.mode !== "playing") return;
    updatePointerFromEvent(event);
  });

  window.addEventListener("pointerup", () => {
    pointer.active = false;
  });

  ui.startBtn.addEventListener("click", resetGame);
  ui.resumeBtn.addEventListener("click", () => setMode("playing"));
  ui.pauseRestartBtn.addEventListener("click", resetGame);
  ui.restartBtn.addEventListener("click", resetGame);

  window.addEventListener("resize", resizeCanvas);

  // Main loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  resizeCanvas();
  syncHud();
  setMode("menu");
  requestAnimationFrame(loop);
})();
