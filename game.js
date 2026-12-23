(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const ARENA_SIZE = canvas.width;
  const SURVIVAL_DURATION = 30;
  const PLAYER_SIZE = 28;
  const PLAYER_SPEED = 270;
  const OBSTACLE_SIZE = 32;

  const keys = new Set();

  let player = {
    x: (ARENA_SIZE - PLAYER_SIZE) / 2,
    y: (ARENA_SIZE - PLAYER_SIZE) / 2,
    size: PLAYER_SIZE,
    speed: PLAYER_SPEED,
  };

  let obstacles = [
    { x: 64, y: 72, size: OBSTACLE_SIZE, vx: 215, vy: 175 },
    { x: ARENA_SIZE - 64 - OBSTACLE_SIZE, y: ARENA_SIZE - 84 - OBSTACLE_SIZE, size: OBSTACLE_SIZE, vx: -190, vy: 225 },
  ];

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

  window.addEventListener("keydown", (event) => {
    const tracked = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"];
    if (tracked.includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());
})();
  function checkCollision(a, b) {
    return (
      a.x < b.x + b.size &&
      a.x + a.size > b.x &&
      a.y < b.y + b.size &&
      a.y + a.size > b.y
    );
  }
  // Timer: 30s survival countdown and score calculation
  // HUD updates and GAME OVER / LEVEL COMPLETED overlays
  // Arena grid, glowing player square, and red obstacles rendering
