(() => {
  "use strict";

  const LEVEL_TARGETS = {
    1: 30,
    2: 45,
  };
  const ARENA_SIZE = 600;
  const ARENA_MARGIN = 26;
  const FLOOR_SIZE = ARENA_SIZE - ARENA_MARGIN * 2;
  const GRID_STEP = 44;
  const STORAGE_KEY = "survival_square_best_v1";
  const UNLOCK_KEY = "survival_square_lvl2_unlocked_v1";
  const MUTE_KEY = "survival_square_muted_v1";

  // Lightweight Web Audio API arcade sound & music engine
  const audio = {
    ctx: null,
    muted: localStorage.getItem(MUTE_KEY) === "1",
    musicTimer: null,
    step: 0,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, dur, type = "square", vol = 0.06, slideTo = null) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    },
    click() {
      this.init();
      this.tone(520, 0.06, "triangle", 0.07, 680);
    },
    hit() {
      this.init();
      this.tone(180, 0.22, "sawtooth", 0.11, 45);
      this.tone(120, 0.26, "square", 0.07, 35);
    },
    pickup() {
      this.init();
      this.tone(587.33, 0.09, "triangle", 0.08, 880);
      setTimeout(() => this.tone(880, 0.12, "triangle", 0.07, 1174.66), 65);
    },
    victory() {
      this.init();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => this.tone(n, 0.16, "triangle", 0.08), i * 110);
      });
    },
    startMusic() {
      if (this.musicTimer) return;
      const bass = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || state.mode !== "playing") return;
        const note = bass[this.step % bass.length];
        this.tone(state.level === 2 ? note * 1.12 : note, 0.14, "triangle", 0.025);
        this.step += 1;
      }, 220);
    },
    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
      if (!this.muted) {
        this.init();
        this.click();
      }
      syncMuteUi();
    },
  };

  const LEVELS = {
    1: {
      name: "CYBER GRID",
      outerBg: "#050912",
      floorA: "#0c1526",
      floorB: "#0f1a2e",
      grid: "rgba(34, 211, 238, 0.1)",
      border: "#22d3ee",
      borderGlow: "rgba(34, 211, 238, 0.45)",
      accent: "#38bdf8",
      corner: "#67e8f9",
      speedMult: 0.85,
      spawnMult: 1.45,
    },
    2: {
      name: "SOLAR FORGE",
      outerBg: "#12080a",
      floorA: "#1c1014",
      floorB: "#231419",
      grid: "rgba(251, 191, 36, 0.1)",
      border: "#fbbf24",
      borderGlow: "rgba(251, 191, 36, 0.42)",
      accent: "#fb7185",
      corner: "#fde68a",
      speedMult: 1.22,
      spawnMult: 0.82,
    },
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    level: document.getElementById("levelValue"),
    score: document.getElementById("scoreValue"),
    best: document.getElementById("bestValue"),
    time: document.getElementById("timeValue"),
    progressLabel: document.getElementById("progressLabel"),
    progressPercent: document.getElementById("progressPercent"),
    progressFill: document.getElementById("progressFill"),
    hp: document.getElementById("hpValue"),
    muteBtn: document.getElementById("muteBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    mainMenuBtn: document.getElementById("mainMenuBtn"),
    status: document.getElementById("statusPill"),
    overlay: document.getElementById("overlay"),
    menuPanel: document.getElementById("menuPanel"),
    pausePanel: document.getElementById("pausePanel"),
    victoryPanel: document.getElementById("victoryPanel"),
    gameOverPanel: document.getElementById("gameOverPanel"),
    victoryScore: document.getElementById("victoryScore"),
    victoryTime: document.getElementById("victoryTime"),
    victoryBest: document.getElementById("victoryBest"),
    nextLevelBtn: document.getElementById("nextLevelBtn"),
    replayLevel1Btn: document.getElementById("replayLevel1Btn"),
    finalScore: document.getElementById("finalScore"),
    finalLevel: document.getElementById("finalLevel"),
    finalTime: document.getElementById("finalTime"),
    finalBest: document.getElementById("finalBest"),
    startBtn: document.getElementById("startBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    pauseRestartBtn: document.getElementById("pauseRestartBtn"),
    restartBtn: document.getElementById("restartBtn"),
    level2Btn: document.getElementById("level2Btn"),
    unlockNote: document.getElementById("unlockNote"),
    levelBtns: document.querySelectorAll(".level-btn"),
  };

  const keys = new Set();
  const pointer = {
    active: false,
    x: ARENA_SIZE / 2,
    y: ARENA_SIZE / 2,
  };

  const state = {
    mode: "menu", // "menu" | "playing" | "paused" | "gameover"
    selectedLevel: 1,
    level: 1,
    level2Unlocked: localStorage.getItem(UNLOCK_KEY) === "1",
    score: 0,
    best: Number(localStorage.getItem(STORAGE_KEY) || 0),
    elapsed: 0,
    spawnTimer: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    flashAlpha: 0,
    flashColor: "#ff2e63",
    player: createPlayer(),
    enemies: [],
    hazards: [],
    powerUps: [],
    powerUpTimer: 6,
    particles: [],
  };

  function createPlayer() {
    return {
      x: ARENA_SIZE / 2,
      y: ARENA_SIZE / 2,
      vx: 0,
      vy: 0,
      size: 26,
      speed: 310,
      accel: 2200,
      friction: 14,
      hp: 3,
      maxHp: 3,
      invuln: 0,
      shieldTime: 0,
      speedBoostTime: 0,
      trail: [],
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
    ui.victoryPanel.classList.toggle("hidden", nextMode !== "victory");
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
    } else if (nextMode === "victory") {
      ui.status.textContent = "VICTORY";
      ui.status.classList.add("victory");
    } else if (nextMode === "gameover") {
      ui.status.textContent = "GAME OVER";
      ui.status.classList.add("gameover");
    }
  }

  function createHazardsForLevel(level) {
    const min = ARENA_MARGIN + 22;
    const max = ARENA_SIZE - ARENA_MARGIN - 22;
    const mid = ARENA_SIZE / 2;

    if (level === 2) {
      return [
        // Two faster opposite horizontal sweepers
        {
          type: "patrol",
          axis: "x",
          x: min + 30,
          y: 145,
          vx: 210,
          vy: 0,
          min,
          max,
          size: 26,
          color: "#ff2e63",
        },
        {
          type: "patrol",
          axis: "x",
          x: max - 30,
          y: ARENA_SIZE - 145,
          vx: -210,
          vy: 0,
          min,
          max,
          size: 26,
          color: "#ff2e63",
        },
        // Faster vertical center sweeper
        {
          type: "patrol",
          axis: "y",
          x: mid,
          y: min + 40,
          vx: 0,
          vy: 195,
          min,
          max,
          size: 26,
          color: "#ff6b35",
        },
        // Diagonal bouncing orb (bottom-left -> top-right)
        {
          type: "bounce",
          x: 150,
          y: 450,
          vx: 155,
          vy: -155,
          size: 24,
          color: "#facc15",
        },
        // Second diagonal bouncing orb (top-right -> bottom-left)
        {
          type: "bounce",
          x: ARENA_SIZE - 150,
          y: 150,
          vx: -145,
          vy: 145,
          size: 22,
          color: "#f97316",
        },
        // Outer vertical patrol lane
        {
          type: "patrol",
          axis: "y",
          x: ARENA_SIZE - 120,
          y: max - 40,
          vx: 0,
          vy: -175,
          min,
          max,
          size: 22,
          color: "#ff9f1c",
        },
        // Orbiting hazard circling the arena center
        {
          type: "orbit",
          cx: mid,
          cy: mid,
          radius: 135,
          angle: 0,
          angularSpeed: 1.55,
          x: mid + 135,
          y: mid,
          vx: 0,
          vy: 0,
          size: 24,
          color: "#fb923c",
        },
      ];
    }

    // Level 1: easy, welcoming introductory patrol hazards (slow & well spaced)
    return [
      {
        type: "patrol",
        axis: "x",
        x: min + 20,
        y: 135,
        vx: 105,
        vy: 0,
        min,
        max,
        size: 24,
        color: "#ff2e63",
      },
      {
        type: "patrol",
        axis: "x",
        x: max - 20,
        y: ARENA_SIZE - 135,
        vx: -105,
        vy: 0,
        min,
        max,
        size: 24,
        color: "#ff2e63",
      },
      {
        type: "patrol",
        axis: "y",
        x: 130,
        y: min + 20,
        vx: 0,
        vy: 95,
        min,
        max,
        size: 24,
        color: "#ff9f1c",
      },
    ];
  }

  function syncLevelLockUi() {
    if (!ui.level2Btn || !ui.unlockNote) return;
    if (state.level2Unlocked) {
      ui.level2Btn.disabled = false;
      ui.level2Btn.classList.remove("locked");
      ui.level2Btn.innerHTML = "LEVEL 2 &bull; FORGE";
      ui.unlockNote.textContent = "Level 2 unlocked! Choose your arena.";
      ui.unlockNote.classList.add("unlocked");
    } else {
      ui.level2Btn.disabled = true;
      ui.level2Btn.classList.add("locked");
      ui.level2Btn.classList.remove("active");
      ui.level2Btn.innerHTML = "&#128274; LEVEL 2 &bull; FORGE";
      ui.unlockNote.textContent = "Complete Level 1 (30s) to unlock Level 2.";
      ui.unlockNote.classList.remove("unlocked");
      if (state.selectedLevel === 2) {
        state.selectedLevel = 1;
        ui.levelBtns.forEach((b) =>
          b.classList.toggle("active", Number(b.dataset.level) === 1)
        );
      }
    }
  }

  function resetGame() {
    if (state.selectedLevel === 2 && !state.level2Unlocked) {
      state.selectedLevel = 1;
    }
    state.level = state.selectedLevel;
    state.evolutionStage = 0;
    state.score = 0;
    state.elapsed = 0;
    state.spawnTimer = 0.65;
    state.shakeTime = 0;
    state.shakeMagnitude = 0;
    state.flashAlpha = 0;
    pointer.active = false;
    state.player = createPlayer();
    state.enemies = [];
    state.hazards = createHazardsForLevel(state.level);
    state.powerUps = [];
    state.powerUpTimer = 5.5;
    state.particles = [];
    syncHud();
    setMode("playing");
  }

  function syncHud() {
    ui.level.textContent = String(state.level);
    ui.score.textContent = Math.floor(state.score);
    ui.best.textContent = Math.floor(state.best);

    const isLvl2 = state.level === 2;
    const target = LEVEL_TARGETS[state.level] || 30;
    const remaining = Math.max(0, target - state.elapsed);
    const pct = Math.min(100, Math.max(0, (state.elapsed / target) * 100));

    ui.time.textContent = `${remaining.toFixed(1)}s`;
    ui.time.classList.toggle("level-2", isLvl2);
    ui.progressLabel.textContent = isLvl2
      ? "LEVEL 2 SURVIVAL"
      : "LEVEL 1 SURVIVAL";
    ui.progressPercent.textContent = `${Math.floor(pct)}%`;
    ui.progressFill.style.width = `${pct.toFixed(1)}%`;
    ui.progressFill.classList.toggle("level-2", isLvl2);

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

    const lvl = LEVELS[state.level] || LEVELS[1];
    const isFast = Math.random() < Math.min(0.42, 0.12 + state.elapsed * 0.008);
    const size = isFast ? 16 : 22;
    const baseSpeed = isFast ? 145 : 95;
    const speed = (baseSpeed + Math.min(130, state.elapsed * 2.4)) * lvl.speedMult;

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

  function rectsOverlap(ax, ay, aSize, bx, by, bSize, inset = 0) {
    const aHalf = aSize / 2 - inset;
    const bHalf = bSize / 2 - inset;
    return (
      Math.abs(ax - bx) < aHalf + bHalf &&
      Math.abs(ay - by) < aHalf + bHalf
    );
  }

  function rectCircleOverlap(rx, ry, rSize, cx, cy, radius, inset = 0) {
    const half = rSize / 2 - inset;
    const closestX = Math.max(rx - half, Math.min(cx, rx + half));
    const closestY = Math.max(ry - half, Math.min(cy, ry + half));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  function isPlayerTouchingHazard(p, h) {
    if (h.type === "bounce" || h.type === "orbit") {
      return rectCircleOverlap(p.x, p.y, p.size, h.x, h.y, h.size / 2, 1);
    }
    return rectsOverlap(p.x, p.y, p.size, h.x, h.y, h.size, 1);
  }

  function syncMuteUi() {
    if (!ui.muteBtn) return;
    ui.muteBtn.textContent = audio.muted ? "🔇" : "🔊";
    ui.muteBtn.classList.toggle("muted", audio.muted);
    ui.muteBtn.setAttribute(
      "aria-label",
      audio.muted ? "Unmute sound" : "Mute sound"
    );
  }

  function triggerGameOver(impactColor) {
    state.player.hp = 0;
    state.flashAlpha = 0.35;
    state.flashColor = impactColor;
    audio.hit();
    spawnParticles(state.player.x, state.player.y, impactColor, 24);
    triggerShake(12, 0.32);

    if (state.score > state.best) {
      state.best = Math.floor(state.score);
      localStorage.setItem(STORAGE_KEY, String(state.best));
    }
    ui.finalScore.textContent = Math.floor(state.score);
    if (ui.finalLevel) ui.finalLevel.textContent = String(state.level);
    ui.finalTime.textContent = `${state.elapsed.toFixed(1)}s`;
    ui.finalBest.textContent = Math.floor(state.best);
    syncHud();
    setMode("gameover");
  }

  function triggerShake(magnitude, duration) {
    state.shakeMagnitude = Math.max(state.shakeMagnitude, magnitude);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function update(dt) {
    if (state.mode !== "playing") return;

    state.elapsed += dt;
    state.score += dt * 10;

    // Completing the current level's survival target shows the Victory screen
    const targetDuration = LEVEL_TARGETS[state.level] || 30;
    if (state.elapsed >= targetDuration) {
      if (state.level === 1 && !state.level2Unlocked) {
        state.level2Unlocked = true;
        localStorage.setItem(UNLOCK_KEY, "1");
        syncLevelLockUi();
      }
      if (state.score > state.best) {
        state.best = Math.floor(state.score);
        localStorage.setItem(STORAGE_KEY, String(state.best));
      }
      spawnParticles(state.player.x, state.player.y, "#34d399", 28);
      audio.victory();
      const eyebrow = ui.victoryPanel.querySelector(".eyebrow");
      const subtitle = ui.victoryPanel.querySelector(".subtitle");
      if (state.level === 2) {
        if (eyebrow) eyebrow.textContent = "LEVEL 2 COMPLETE";
        if (subtitle) {
          subtitle.textContent =
            "You conquered Survival Square and survived all 45 seconds!";
        }
        ui.nextLevelBtn.textContent = "PLAY AGAIN";
      } else {
        if (eyebrow) eyebrow.textContent = "LEVEL 1 COMPLETE";
        if (subtitle) {
          subtitle.textContent =
            "You survived 30 seconds. Level 2 is now unlocked!";
        }
        ui.nextLevelBtn.textContent = "PLAY LEVEL 2";
      }
      ui.victoryScore.textContent = Math.floor(state.score);
      ui.victoryTime.textContent = `${targetDuration.toFixed(1)}s`;
      ui.victoryBest.textContent = Math.floor(state.best);
      syncHud();
      setMode("victory");
      return;
    }

    // Smooth player movement (Arrow Keys / WASD + touch drag)
    const p = state.player;
    if (p.shieldTime > 0) p.shieldTime = Math.max(0, p.shieldTime - dt);
    if (p.speedBoostTime > 0) p.speedBoostTime = Math.max(0, p.speedBoostTime - dt);
    const activeSpeed = p.speed * (p.speedBoostTime > 0 ? 1.45 : 1);
    let ix = 0;
    let iy = 0;

    if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) iy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      const targetVx = (ix / len) * activeSpeed;
      const targetVy = (iy / len) * activeSpeed;
      p.vx += (targetVx - p.vx) * Math.min(1, (p.accel / activeSpeed) * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, (p.accel / activeSpeed) * dt);
    } else if (pointer.active) {
      const toX = pointer.x - p.x;
      const toY = pointer.y - p.y;
      const dist = Math.hypot(toX, toY);
      if (dist > 4) {
        const targetVx = (toX / dist) * activeSpeed;
        const targetVy = (toY / dist) * activeSpeed;
        p.vx += (targetVx - p.vx) * Math.min(1, 10 * dt);
        p.vy += (targetVy - p.vy) * Math.min(1, 10 * dt);
      } else {
        p.vx *= Math.max(0, 1 - p.friction * dt);
        p.vy *= Math.max(0, 1 - p.friction * dt);
      }
    } else {
      const damp = Math.exp(-p.friction * dt);
      p.vx *= damp;
      p.vy *= damp;
      if (Math.abs(p.vx) < 2) p.vx = 0;
      if (Math.abs(p.vy) < 2) p.vy = 0;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep player strictly inside the arena boundaries
    const half = p.size / 2;
    const wallPad = ARENA_MARGIN + 3;
    const minPos = wallPad + half;
    const maxPos = ARENA_SIZE - wallPad - half;

    if (p.x < minPos) {
      p.x = minPos;
      p.vx = 0;
    } else if (p.x > maxPos) {
      p.x = maxPos;
      p.vx = 0;
    }
    if (p.y < minPos) {
      p.y = minPos;
      p.vy = 0;
    } else if (p.y > maxPos) {
      p.y = maxPos;
      p.vy = 0;
    }

    // Subtle motion trail
    if (Math.hypot(p.vx, p.vy) > 40) {
      p.trail.push({ x: p.x, y: p.y, alpha: 0.35 });
      if (p.trail.length > 8) p.trail.shift();
    }
    for (let i = p.trail.length - 1; i >= 0; i -= 1) {
      p.trail[i].alpha -= dt * 2.2;
      if (p.trail[i].alpha <= 0) p.trail.splice(i, 1);
    }

    if (p.invuln > 0) p.invuln -= dt;

    // Spawning
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      const lvl = LEVELS[state.level] || LEVELS[1];
      const interval = Math.max(0.28, (1.05 - state.elapsed * 0.015) * lvl.spawnMult);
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

        if (rectsOverlap(p.x, p.y, p.size, e.x, e.y, e.size, 1.5)) {
          state.enemies.splice(i, 1);
          spawnParticles(e.x, e.y, e.color, 14);

          if (p.invuln <= 0) {
            p.hp -= 1;
            p.invuln = 1.0;
            triggerShake(9, 0.25);

            if (p.hp <= 0) {
              triggerGameOver(e.color);
              return;
            }
          }
        }
      }

      // Hazard evolution milestones: add new predictable directions over time
      const minH = ARENA_MARGIN + 22;
      const maxH = ARENA_SIZE - ARENA_MARGIN - 22;
      if (state.evolutionStage < 1 && state.elapsed >= 10) {
        state.evolutionStage = 1;
        const newVertical = {
          type: "patrol",
          axis: "y",
          x: state.level === 1 ? ARENA_SIZE - 170 : 150,
          y: minH,
          vx: 0,
          vy: state.level === 1 ? 145 : 175,
          min: minH,
          max: maxH,
          size: 24,
          color: "#ff9f1c",
        };
        state.hazards.push(newVertical);
        spawnParticles(newVertical.x, newVertical.y, newVertical.color, 16);
      }

      if (state.evolutionStage < 2 && state.elapsed >= 20) {
        state.evolutionStage = 2;
        const orbX = p.x > ARENA_SIZE / 2 ? minH + 40 : maxH - 40;
        const orbY = p.y > ARENA_SIZE / 2 ? minH + 40 : maxH - 40;
        const newOrb = {
          type: "bounce",
          x: orbX,
          y: orbY,
          vx: orbX < ARENA_SIZE / 2 ? 125 : -125,
          vy: orbY < ARENA_SIZE / 2 ? 125 : -125,
          size: 22,
          color: "#facc15",
        };
        state.hazards.push(newOrb);
        spawnParticles(newOrb.x, newOrb.y, newOrb.color, 18);
      }

      // Predictable moving arena hazards with gradual speed scaling
      const speedScale = Math.min(1.65, 1 + state.elapsed * 0.012);
      const wallPadHazard = ARENA_MARGIN + 3;
      for (const h of state.hazards) {
        if (h.type === "orbit") {
          h.angle += h.angularSpeed * speedScale * dt;
          h.x = h.cx + Math.cos(h.angle) * h.radius;
          h.y = h.cy + Math.sin(h.angle) * h.radius;
        } else {
          h.x += h.vx * speedScale * dt;
          h.y += h.vy * speedScale * dt;
        }

        if (h.type === "patrol") {
          if (h.axis === "x") {
            if (h.x <= h.min) {
              h.x = h.min;
              h.vx = Math.abs(h.vx);
            } else if (h.x >= h.max) {
              h.x = h.max;
              h.vx = -Math.abs(h.vx);
            }
          } else {
            if (h.y <= h.min) {
              h.y = h.min;
              h.vy = Math.abs(h.vy);
            } else if (h.y >= h.max) {
              h.y = h.max;
              h.vy = -Math.abs(h.vy);
            }
          }
        } else if (h.type === "bounce") {
          const halfH = h.size / 2;
          if (h.x - halfH <= wallPadHazard) {
            h.x = wallPadHazard + halfH;
            h.vx = Math.abs(h.vx);
          } else if (h.x + halfH >= ARENA_SIZE - wallPadHazard) {
            h.x = ARENA_SIZE - wallPadHazard - halfH;
            h.vx = -Math.abs(h.vx);
          }
          if (h.y - halfH <= wallPadHazard) {
            h.y = wallPadHazard + halfH;
            h.vy = Math.abs(h.vy);
          } else if (h.y + halfH >= ARENA_SIZE - wallPadHazard) {
            h.y = ARENA_SIZE - wallPadHazard - halfH;
            h.vy = -Math.abs(h.vy);
          }
        }

          if (isPlayerTouchingHazard(p, h)) {
            if (p.shieldTime > 0) {
              p.shieldTime = 0;
              p.invuln = 0.8;
              state.flashAlpha = 0.22;
              state.flashColor = "#34d399";
              spawnParticles(p.x, p.y, "#34d399", 18);
              triggerShake(6, 0.18);
              audio.click();
            } else if (p.invuln <= 0) {
              triggerGameOver(h.color);
              return;
            }
          }
        }

        // Collectible power-ups (temporary shield & speed boost)
        state.powerUpTimer -= dt;
        if (state.powerUpTimer <= 0 && state.powerUps.length < 2) {
          const padPU = ARENA_MARGIN + 52;
          const type = Math.random() < 0.5 ? "shield" : "speed";
          const px = padPU + Math.random() * (ARENA_SIZE - padPU * 2);
          const py = padPU + Math.random() * (ARENA_SIZE - padPU * 2);
          state.powerUps.push({
            type,
            x: px,
            y: py,
            size: 22,
            life: 10,
            color: type === "shield" ? "#34d399" : "#facc15",
          });
          state.powerUpTimer = 8 + Math.random() * 4;
        }

        for (let i = state.powerUps.length - 1; i >= 0; i -= 1) {
          const pu = state.powerUps[i];
          pu.life -= dt;
          if (pu.life <= 0) {
            state.powerUps.splice(i, 1);
            continue;
          }
          if (rectCircleOverlap(p.x, p.y, p.size, pu.x, pu.y, pu.size / 2 + 4, 0)) {
            if (pu.type === "shield") {
              p.shieldTime = 5;
            } else {
              p.speedBoostTime = 5;
            }
            spawnParticles(pu.x, pu.y, pu.color, 16);
            audio.pickup();
            state.powerUps.splice(i, 1);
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
        const lvl = LEVELS[state.level] || LEVELS[1];
        const m = ARENA_MARGIN;
        const inner = FLOOR_SIZE;

        // 1. Dark arcade outer frame
        ctx.fillStyle = lvl.outerBg;
        ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);

        // Subtle outer border stripes for arcade cabinet feel
        ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < ARENA_SIZE; i += 16) {
          ctx.moveTo(i, 0);
          ctx.lineTo(i, m);
          ctx.moveTo(i, ARENA_SIZE - m);
          ctx.lineTo(i, ARENA_SIZE);
        }
        ctx.stroke();

        // 2. Arena floor (subtle tiled checkerboard)
        ctx.save();
        ctx.beginPath();
        ctx.rect(m, m, inner, inner);
        ctx.clip();

        const cols = Math.ceil(inner / GRID_STEP);
        for (let r = 0; r < cols; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            ctx.fillStyle = (r + c) % 2 === 0 ? lvl.floorA : lvl.floorB;
            ctx.fillRect(m + c * GRID_STEP, m + r * GRID_STEP, GRID_STEP, GRID_STEP);
          }
        }

        // Floor grid lines
        ctx.strokeStyle = lvl.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = m + GRID_STEP; x < ARENA_SIZE - m; x += GRID_STEP) {
          ctx.moveTo(x, m);
          ctx.lineTo(x, ARENA_SIZE - m);
        }
        for (let y = m + GRID_STEP; y < ARENA_SIZE - m; y += GRID_STEP) {
          ctx.moveTo(m, y);
          ctx.lineTo(ARENA_SIZE - m, y);
        }
        ctx.stroke();

        // Decorative center reticle & arena crosshairs
        const cx = ARENA_SIZE / 2;
        const cy = ARENA_SIZE / 2;
        ctx.strokeStyle = lvl.grid;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 86, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 28, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(m + 24, cy);
        ctx.lineTo(ARENA_SIZE - m - 24, cy);
        ctx.moveTo(cx, m + 24);
        ctx.lineTo(cx, ARENA_SIZE - m - 24);
        ctx.stroke();
        ctx.setLineDash([]);

        // Level badge watermark on floor
        ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
        ctx.font = "800 54px 'Inter', 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`LVL 0${state.level}`, cx, cy - 125);

        // Subtle Level 1 onboarding hints (first 12s)
        if (state.mode === "playing" && state.level === 1 && state.elapsed < 12) {
          let tip = "";
          if (state.elapsed < 4) {
            tip = "MOVE: WASD / ARROW KEYS";
          } else if (state.elapsed < 8) {
            tip = "AVOID HAZARDS • 1 HIT = GAME OVER";
          } else {
            tip = "SURVIVE 30s TO UNLOCK LEVEL 2";
          }
          ctx.fillStyle = "rgba(103, 232, 249, 0.65)";
          ctx.font = "700 13px 'Inter', 'Segoe UI', system-ui, sans-serif";
          ctx.fillText(tip, cx, ARENA_SIZE - m - 22);
        }

        // Subtle floor vignette
        const grad = ctx.createRadialGradient(cx, cy, inner * 0.25, cx, cy, inner * 0.72);
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0.38)");
        ctx.fillStyle = grad;
        ctx.fillRect(m, m, inner, inner);

        ctx.restore();

        // 3. Clearly visible glowing boundary walls
        ctx.save();
        ctx.shadowColor = lvl.borderGlow;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = lvl.border;
        ctx.lineWidth = 3;
        ctx.strokeRect(m, m, inner, inner);
        ctx.restore();

        // Inner caution frame
        ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
        ctx.lineWidth = 1;
        ctx.strokeRect(m + 6, m + 6, inner - 12, inner - 12);

        // 4. Decorative corner pylons / beacons
        const corners = [
          [m, m],
          [ARENA_SIZE - m, m],
          [ARENA_SIZE - m, ARENA_SIZE - m],
          [m, ARENA_SIZE - m],
        ];
        for (const [px, py] of corners) {
          ctx.fillStyle = lvl.outerBg;
          ctx.fillRect(px - 8, py - 8, 16, 16);
          ctx.strokeStyle = lvl.corner;
          ctx.lineWidth = 2;
          ctx.strokeRect(px - 8, py - 8, 16, 16);
          ctx.fillStyle = lvl.border;
          ctx.fillRect(px - 3, py - 3, 6, 6);
        }

        // Perimeter midpoint markers
        const mid = ARENA_SIZE / 2;
        ctx.fillStyle = lvl.accent;
        ctx.fillRect(mid - 16, m - 2, 32, 4);
        ctx.fillRect(mid - 16, ARENA_SIZE - m - 2, 32, 4);
        ctx.fillRect(m - 2, mid - 16, 4, 32);
        ctx.fillRect(ARENA_SIZE - m - 2, mid - 16, 4, 32);
      }

      function drawPlayer() {
        const p = state.player;
        const blinking = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
        if (blinking) return;

        const half = p.size / 2;

        // Motion afterimage trail
        for (const t of p.trail) {
          ctx.save();
          ctx.globalAlpha = t.alpha * 0.65;
          ctx.fillStyle = "#22d3ee";
          ctx.fillRect(t.x - half * 0.8, t.y - half * 0.8, p.size * 0.8, p.size * 0.8);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        // Bright arcade glow
        ctx.shadowColor = "rgba(34, 211, 238, 0.85)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#00f0ff";
        ctx.fillRect(-half, -half, p.size, p.size);

        // Crisp outer border
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ecfeff";
        ctx.lineWidth = 2;
        ctx.strokeRect(-half + 1, -half + 1, p.size - 2, p.size - 2);

        // Inner pulsing spirit core
        const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.16;
        const coreSize = 10 * pulse;
        ctx.fillStyle = p.speedBoostTime > 0 ? "#fef08a" : "#ecfeff";
        ctx.fillRect(-coreSize / 2, -coreSize / 2, coreSize, coreSize);

        // Active shield ring
        if (p.shieldTime > 0) {
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2.5;
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, half + 8 + Math.sin(performance.now() * 0.012) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Active speed boost aura
        if (p.speedBoostTime > 0) {
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, half + 13, performance.now() * 0.005, performance.now() * 0.005 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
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

      function drawHazards() {
        for (const h of state.hazards) {
          // Draw subtle dashed guide track for patrol hazards
          if (h.type === "patrol") {
            ctx.save();
            ctx.strokeStyle = "rgba(255, 46, 99, 0.24)";
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 8]);
            ctx.beginPath();
            if (h.axis === "x") {
              ctx.moveTo(h.min, h.y);
              ctx.lineTo(h.max, h.y);
            } else {
              ctx.moveTo(h.x, h.min);
              ctx.lineTo(h.x, h.max);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          } else if (h.type === "orbit") {
            ctx.save();
            ctx.strokeStyle = "rgba(251, 146, 60, 0.24)";
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 8]);
            ctx.beginPath();
            ctx.arc(h.cx, h.cy, h.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          // Draw high-contrast hazard body
          const half = h.size / 2;
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.shadowColor = h.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = h.color;

          if (h.type === "bounce" || h.type === "orbit") {
            ctx.beginPath();
            ctx.arc(0, 0, half, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = "#fff7ed";
            ctx.beginPath();
            ctx.arc(0, 0, 4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-half, -half, h.size, h.size);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = "#fff1f2";
            ctx.lineWidth = 2;
            ctx.strokeRect(-half + 1, -half + 1, h.size - 2, h.size - 2);
            // Inner warning diamond
            ctx.fillStyle = "#fff1f2";
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-4, -4, 8, 8);
          }
          ctx.restore();
        }
      }

      function drawPowerUps() {
        const t = performance.now() * 0.006;
        for (const pu of state.powerUps) {
          const bob = Math.sin(t + pu.x) * 3;
          const r = pu.size / 2;
          ctx.save();
          ctx.translate(pu.x, pu.y + bob);
          ctx.shadowColor = pu.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = "rgba(7, 11, 20, 0.85)";
          ctx.beginPath();
          ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = pu.color;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.fillStyle = pu.color;
          ctx.font = "800 12px 'Inter', 'Segoe UI', system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(pu.type === "shield" ? "S" : "»", 0, 0.5);
          ctx.restore();
        }
      }

      function render() {
        ctx.save();
        if (state.shakeTime > 0 && state.shakeMagnitude > 0) {
          const ox = (Math.random() * 2 - 1) * state.shakeMagnitude;
          const oy = (Math.random() * 2 - 1) * state.shakeMagnitude;
          ctx.translate(ox, oy);
        }

        drawArena();
        drawHazards();
        drawPowerUps();
        drawParticles();
        drawEnemies();
        drawPlayer();

        // Subtle impact flash overlay
        if (state.flashAlpha > 0.01) {
          ctx.fillStyle = state.flashColor;
          ctx.globalAlpha = state.flashAlpha;
          ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);
          ctx.globalAlpha = 1;
          state.flashAlpha *= 0.86;
        }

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

      window.addEventListener("blur", () => {
        keys.clear();
        pointer.active = false;
      });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          keys.clear();
          pointer.active = false;
        } else {
          lastTime = performance.now();
          accumulator = 0;
        }
      });

      function updatePointerFromEvent(event) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const scaleX = ARENA_SIZE / rect.width;
        const scaleY = ARENA_SIZE / rect.height;
        pointer.x = Math.max(0, Math.min(ARENA_SIZE, (event.clientX - rect.left) * scaleX));
        pointer.y = Math.max(0, Math.min(ARENA_SIZE, (event.clientY - rect.top) * scaleY));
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

      ui.levelBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const lvl = Number(btn.dataset.level) === 2 ? 2 : 1;
          if (lvl === 2 && !state.level2Unlocked) return;
          state.selectedLevel = lvl;
          state.level = lvl;
          ui.levelBtns.forEach((b) => b.classList.toggle("active", b === btn));
          syncHud();
        });
      });

      ui.startBtn.addEventListener("click", () => {
        audio.click();
        audio.startMusic();
        accumulator = 0;
        lastTime = performance.now();
        resetGame();
      });
      if (ui.muteBtn) {
        ui.muteBtn.addEventListener("click", () => audio.toggleMute());
      }
      if (ui.pauseBtn) {
        ui.pauseBtn.addEventListener("click", () => {
          audio.click();
          if (state.mode === "playing") {
            setMode("paused");
          } else if (state.mode === "paused") {
            accumulator = 0;
            lastTime = performance.now();
            setMode("playing");
          }
        });
      }
      if (ui.mainMenuBtn) {
        ui.mainMenuBtn.addEventListener("click", () => {
          audio.click();
          keys.clear();
          pointer.active = false;
          accumulator = 0;
          lastTime = performance.now();
          state.enemies = [];
          state.hazards = [];
          state.particles = [];
          state.level = state.selectedLevel;
          syncLevelLockUi();
          syncHud();
          setMode("menu");
        });
      }
      ui.resumeBtn.addEventListener("click", () => {
        accumulator = 0;
        lastTime = performance.now();
        setMode("playing");
      });
      ui.pauseRestartBtn.addEventListener("click", () => {
        accumulator = 0;
        lastTime = performance.now();
        resetGame();
      });
      ui.restartBtn.addEventListener("click", () => {
        audio.click();
        audio.startMusic();
        accumulator = 0;
        lastTime = performance.now();
        resetGame();
      });
      ui.nextLevelBtn.addEventListener("click", () => {
        audio.click();
        audio.startMusic();
        state.selectedLevel = 2;
        ui.levelBtns.forEach((b) =>
          b.classList.toggle("active", Number(b.dataset.level) === 2)
        );
        accumulator = 0;
        lastTime = performance.now();
        resetGame();
      });
      ui.replayLevel1Btn.addEventListener("click", () => {
        audio.click();
        audio.startMusic();
        state.selectedLevel = 1;
        ui.levelBtns.forEach((b) =>
          b.classList.toggle("active", Number(b.dataset.level) === 1)
        );
        accumulator = 0;
        lastTime = performance.now();
        resetGame();
      });

      window.addEventListener("resize", resizeCanvas);

      // Fixed-timestep main loop for consistent physics across frame rates
      const FIXED_DT = 1 / 60;
      const MAX_FRAME_DT = 0.05;
      let lastTime = performance.now();
      let accumulator = 0;

      function loop(now) {
        const frameDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;

        if (state.mode === "playing") {
          accumulator += frameDt;
          while (accumulator >= FIXED_DT) {
            update(FIXED_DT);
            accumulator -= FIXED_DT;
          }
        } else {
          accumulator = 0;
        }

        render();
        requestAnimationFrame(loop);
      }

      // Boot
      resizeCanvas();
      syncMuteUi();
      syncLevelLockUi();
      syncHud();
      setMode("menu");
      requestAnimationFrame(loop);
    }) ();
