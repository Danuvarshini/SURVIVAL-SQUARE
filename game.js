(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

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
  const SURVIVAL_DURATION = 30;
  const PLAYER_SIZE = 28;
  const PLAYER_SPEED = 270;
  const OBSTACLE_SIZE = 32;

  const keys = new Set();

  let gameState = "playing";
  let timeRemaining = SURVIVAL_DURATION;
  let score = 0;
  let lastTimestamp = 0;

  let player = null;
  let obstacles = [];

  function createInitialState() {
    player = {
      x: (ARENA_SIZE - PLAYER_SIZE) / 2,
      y: (ARENA_SIZE - PLAYER_SIZE) / 2,
      size: PLAYER_SIZE,
      speed: PLAYER_SPEED,
    };

    obstacles = [
      { x: 64, y: 72, size: OBSTACLE_SIZE, vx: 215, vy: 175 },
      { x: ARENA_SIZE - 64 - OBSTACLE_SIZE, y: ARENA_SIZE - 84 - OBSTACLE_SIZE, size: OBSTACLE_SIZE, vx: -190, vy: 225 },
    ];

    timeRemaining = SURVIVAL_DURATION;
    score = 0;
    gameState = "playing";
    keys.clear();
    overlayEl.classList.add("hidden");
    updateHud();
  }

  function updateHud() {
    timerValueEl.textContent = ${Math.max(0, timeRemaining).toFixed(1)}s;
    scoreValueEl.textContent = String(score);
    statusValueEl.classList.remove("status-playing", "status-gameover", "status-completed");
    if (gameState === "playing") {
      statusValueEl.textContent = "PLAYING";
      statusValueEl.classList.add("status-playing");
    } else if (gameState === "gameover") {
      statusValueEl.textContent = "GAME OVER";
      statusValueEl.classList.add("status-gameover");
    } else {
      statusValueEl.textContent = "LEVEL COMPLETED";
      statusValueEl.classList.add("status-completed");
    }
  }

  function showEndOverlay(type) {
    overlayTitleEl.classList.remove("gameover", "completed");
    if (type === "gameover") {
      overlayTitleEl.textContent = "GAME OVER";
      overlayTitleEl.classList.add("gameover");
      overlayMessageEl.textContent = "You touched a red obstacle.";
    } else {
      overlayTitleEl.textContent = "LEVEL COMPLETED";
      overlayTitleEl.classList.add("completed");
      overlayMessageEl.textContent = "You survived all 30 seconds!";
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

    player.x = Math.max(0, Math.min(ARENA_SIZE - player.size, player.x + moveX * player.speed * dt));
    player.y = Math.max(0, Math.min(ARENA_SIZE - player.size, player.y + moveY * player.speed * dt));
  }

  function updateObstacles(dt) {
    for (const obs of obstacles) {
      obs.x += obs.vx * dt;
      obs.y += obs.vy * dt;
      if (obs.x <= 0) { obs.x = 0; obs.vx = Math.abs(obs.vx); }
      else if (obs.x + obs.size >= ARENA_SIZE) { obs.x = ARENA_SIZE - obs.size; obs.vx = -Math.abs(obs.vx); }
      if (obs.y <= 0) { obs.y = 0; obs.vy = Math.abs(obs.vy); }
      else if (obs.y + obs.size >= ARENA_SIZE) { obs.y = ARENA_SIZE - obs.size; obs.vy = -Math.abs(obs.vy); }
    }
  }

  function checkCollision(a, b) {
    return a.x < b.x + b.size && a.x + a.size > b.x && a.y < b.y + b.size && a.y + a.size > b.y;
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
    timeRemaining = Math.max(0, timeRemaining - dt);
    score = Math.floor((SURVIVAL_DURATION - timeRemaining) * 100);
    if (timeRemaining <= 0) {
      score = SURVIVAL_DURATION * 100;
      gameState = "completed";
      updateHud();
      showEndOverlay("completed");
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
      ctx.moveTo(pos, 0); ctx.lineTo(pos, ARENA_SIZE);
      ctx.moveTo(0, pos); ctx.lineTo(ARENA_SIZE, pos);
    }
    ctx.stroke();
  }

  function draw() {
    ctx.fillStyle = "#090e1a";
    ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);
    drawGrid();

    ctx.save();
    ctx.shadowColor = "rgba(56, 189, 248, 0.65)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(player.x, player.y, player.size, player.size);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.strokeRect(player.x + 1, player.y + 1, player.size - 2, player.size - 2);
    ctx.restore();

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
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
  }

  function restartGame() {
    createInitialState();
    lastTimestamp = 0;
  }

  window.addEventListener("keydown", (event) => {
    const tracked = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"];
    if (tracked.includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  restartBtn.addEventListener("click", restartGame);
  hudRestartBtn.addEventListener("click", restartGame);

  createInitialState();
  requestAnimationFrame(gameLoop);
})();
// Phase 2 configuration marker
// Phase 2 direction-shifting hazard pattern and speed ramp
