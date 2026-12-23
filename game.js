(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const phaseValueEl = document.getElementById("phase-value");
  const timerValueEl = document.getElementById("timer-value");
  const scoreValueEl = document.getElementById("score-value");
  const statusValueEl = document.getElementById("status-value");

  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlay-title");
  const overlayMessageEl = document.getElementById("overlay-message");
  const overlayScoreValueEl = document.getElementById("overlay-score-value");
  const restartBtn = document.getElementById("restart-btn");
  const hudRestartBtn = document.getElementById("hud-restart-btn");

  const ARENA_SIZE = canvas.width;
  const PHASE_1_DURATION = 30;
  const PHASE_2_DURATION = 45;
  const PLAYER_SIZE = 28;
  const PLAYER_SPEED = 270;
  const OBSTACLE_SIZE = 32;

  const keys = new Set();

  let currentPhase = 1; // 1 | 2
  let gameState = "playing"; // "playing" | "gameover" | "phase1_completed" | "victory"
  let timeRemaining = PHASE_1_DURATION;
  let baseScore = 0;
  let score = 0;
  let lastTimestamp = 0;

  let player = null;
  let obstacles = [];

  function resetPlayerToCenter() {
    player = {
      x: (ARENA_SIZE - PLAYER_SIZE) / 2,
      y: (ARENA_SIZE - PLAYER_SIZE) / 2,
      size: PLAYER_SIZE,
      speed: PLAYER_SPEED,
    };
  }

  function createPhase1Obstacles() {
    return [
      {
        x: 64,
        y: 72,
        size: OBSTACLE_SIZE,
        vx: 215,
        vy: 175,
        pattern: "linear",
      },
      {
        x: ARENA_SIZE - 64 - OBSTACLE_SIZE,
        y: ARENA_SIZE - 84 - OBSTACLE_SIZE,
        size: OBSTACLE_SIZE,
        vx: -190,
        vy: 225,
        pattern: "linear",
      },
    ];
  }

  function createPhase2Obstacles() {
    return [
      // Pattern 1: Classic linear wall-bouncing
      {
        x: 52,
        y: 52,
        size: OBSTACLE_SIZE,
        vx: 210,
        vy: 185,
        pattern: "linear",
      },
      {
        x: ARENA_SIZE - 52 - OBSTACLE_SIZE,
        y: 60,
        size: OBSTACLE_SIZE,
        vx: -195,
        vy: 215,
        pattern: "linear",
      },
      // Pattern 2: Unpredictable-yet-fair steering with periodic direction shifts
      {
        x: 60,
        y: ARENA_SIZE - 60 - OBSTACLE_SIZE,
        size: OBSTACLE_SIZE,
        vx: 185,
        vy: -205,
        pattern: "shift",
        shiftTimer: 1.4,
        shiftInterval: 1.8,
      },
      {
        x: ARENA_SIZE - 60 - OBSTACLE_SIZE,
        y: ARENA_SIZE - 60 - OBSTACLE_SIZE,
        size: OBSTACLE_SIZE,
        vx: -220,
        vy: -175,
        pattern: "shift",
        shiftTimer: 0.9,
        shiftInterval: 1.5,
      },
    ];
  }

  function startPhase(phase) {
    currentPhase = phase;
    resetPlayerToCenter();
    keys.clear();

    if (phase === 1) {
      timeRemaining = PHASE_1_DURATION;
      baseScore = 0;
      score = 0;
      obstacles = createPhase1Obstacles();
    } else {
      timeRemaining = PHASE_2_DURATION;
      baseScore = score;
      obstacles = createPhase2Obstacles();
    }

    gameState = "playing";
    overlayEl.classList.add("hidden");
    updateHud();
  }

  function updateHud() {
    phaseValueEl.textContent = `PHASE ${currentPhase}`;
    timerValueEl.textContent = `${Math.max(0, timeRemaining).toFixed(1)}s`;
    scoreValueEl.textContent = String(score);

    statusValueEl.classList.remove("status-playing", "status-gameover", "status-completed");
    if (gameState === "playing") {
      statusValueEl.textContent = "PLAYING";
      statusValueEl.classList.add("status-playing");
    } else if (gameState === "gameover") {
      statusValueEl.textContent = "GAME OVER";
      statusValueEl.classList.add("status-gameover");
    } else if (gameState === "phase1_completed") {
      statusValueEl.textContent = "LEVEL COMPLETED";
      statusValueEl.classList.add("status-completed");
    } else {
      statusValueEl.textContent = "FINAL VICTORY";
      statusValueEl.classList.add("status-completed");
    }
  }

  function showEndOverlay(type) {
    overlayTitleEl.classList.remove("gameover", "completed");

    if (type === "gameover") {
      overlayTitleEl.textContent = "GAME OVER";
      overlayTitleEl.classList.add("gameover");
      overlayMessageEl.textContent = `You touched a red obstacle in Phase ${currentPhase}.`;
      restartBtn.textContent = "RESTART";
    } else if (type === "phase1_completed") {
      overlayTitleEl.textContent = "LEVEL COMPLETED";
      overlayTitleEl.classList.add("completed");
      overlayMessageEl.textContent = "Phase 1 cleared! Ready for Phase 2 (45s, 4 obstacles)?";
      restartBtn.textContent = "START PHASE 2";
    } else {
      overlayTitleEl.textContent = "FINAL VICTORY";
      overlayTitleEl.classList.add("completed");
      overlayMessageEl.textContent = "You survived both phases and conquered the arena!";
      restartBtn.textContent = "PLAY AGAIN";
    }

    overlayScoreValueEl.textContent = String(score);
    overlayEl.classList.remove("hidden");
  }

  function updatePlayer(dt) {
    let moveX = 0;
    let moveY = 0;

    if (keys.has("ArrowLeft") || keys.has("KeyA")) moveX -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) moveX += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) moveY -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const invSqrt2 = 1 / Math.SQRT2;
      moveX *= invSqrt2;
      moveY *= invSqrt2;
    }

    player.x += moveX * player.speed * dt;
    player.y += moveY * player.speed * dt;

    player.x = Math.max(0, Math.min(ARENA_SIZE - player.size, player.x));
    player.y = Math.max(0, Math.min(ARENA_SIZE - player.size, player.y));
  }

  function updateObstacles(dt) {
    // In Phase 2, obstacles gradually speed up over the 45-second duration (up to +45%)
    const speedMultiplier =
      currentPhase === 2
        ? 1 + 0.45 * ((PHASE_2_DURATION - timeRemaining) / PHASE_2_DURATION)
        : 1;

    for (const obs of obstacles) {
      if (obs.pattern === "shift") {
        obs.shiftTimer -= dt;
        if (obs.shiftTimer <= 0) {
          obs.shiftTimer = obs.shiftInterval;
          // Rotate velocity vector by a fair, moderate angle (-35° to +35°)
          const angle = (Math.random() * 70 - 35) * (Math.PI / 180);
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const nextVx = obs.vx * cos - obs.vy * sin;
          const nextVy = obs.vx * sin + obs.vy * cos;
          obs.vx = nextVx;
          obs.vy = nextVy;
        }
      }

      obs.x += obs.vx * speedMultiplier * dt;
      obs.y += obs.vy * speedMultiplier * dt;

      if (obs.x <= 0) {
        obs.x = 0;
        obs.vx = Math.abs(obs.vx);
      } else if (obs.x + obs.size >= ARENA_SIZE) {
        obs.x = ARENA_SIZE - obs.size;
        obs.vx = -Math.abs(obs.vx);
      }

      if (obs.y <= 0) {
        obs.y = 0;
        obs.vy = Math.abs(obs.vy);
      } else if (obs.y + obs.size >= ARENA_SIZE) {
        obs.y = ARENA_SIZE - obs.size;
        obs.vy = -Math.abs(obs.vy);
      }
    }
  }

  function checkCollision(a, b) {
    return (
      a.x < b.x + b.size &&
      a.x + a.size > b.x &&
      a.y < b.y + b.size &&
      a.y + a.size > b.y
    );
  }

  function update(dt) {
    if (gameState !== "playing") return;

    updatePlayer(dt);
    updateObstacles(dt);

    for (const obs of obstacles) {
      if (checkCollision(player, obs)) {
        gameState = "gameover";
        updateHud();
        showEndOverlay("gameover");
        return;
      }
    }

    const phaseDuration = currentPhase === 1 ? PHASE_1_DURATION : PHASE_2_DURATION;
    timeRemaining = Math.max(0, timeRemaining - dt);
    const elapsed = phaseDuration - timeRemaining;
    const pointsPerSecond = currentPhase === 1 ? 100 : 150;
    score = baseScore + Math.floor(elapsed * pointsPerSecond);

    if (timeRemaining <= 0) {
      score = baseScore + phaseDuration * pointsPerSecond;
      if (currentPhase === 1) {
        gameState = "phase1_completed";
        updateHud();
        showEndOverlay("phase1_completed");
      } else {
        gameState = "victory";
        updateHud();
        showEndOverlay("victory");
      }
      return;
    }

    updateHud();
  }

  function drawGrid() {
    const step = 40;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let pos = step; pos < ARENA_SIZE; pos += step) {
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, ARENA_SIZE);
      ctx.moveTo(0, pos);
      ctx.lineTo(ARENA_SIZE, pos);
    }
    ctx.stroke();
  }

  function draw() {
    ctx.fillStyle = "#090e1a";
    ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);

    drawGrid();

    // Draw player square
    ctx.save();
    ctx.shadowColor = "rgba(56, 189, 248, 0.65)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(player.x, player.y, player.size, player.size);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.strokeRect(player.x + 1, player.y + 1, player.size - 2, player.size - 2);
    ctx.restore();

    // Draw red obstacles
    for (const obs of obstacles) {
      ctx.save();
      ctx.shadowColor = "rgba(239, 68, 68, 0.65)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(obs.x, obs.y, obs.size, obs.size);
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x + 1, obs.y + 1, obs.size - 2, obs.size - 2);
      ctx.restore();
    }
  }

  function gameLoop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }

    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(gameLoop);
  }

  function handleOverlayAction() {
    lastTimestamp = 0;
    if (gameState === "phase1_completed") {
      startPhase(2);
    } else {
      startPhase(1);
    }
  }

  function restartFromPhase1() {
    lastTimestamp = 0;
    startPhase(1);
  }

  window.addEventListener("keydown", (event) => {
    const tracked = [
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
    ];
    if (tracked.includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    }
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  restartBtn.addEventListener("click", handleOverlayAction);
  hudRestartBtn.addEventListener("click", restartFromPhase1);

  startPhase(1);
  requestAnimationFrame(gameLoop);
})();
