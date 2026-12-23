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

  window.addEventListener("keydown", (event) => {
    const tracked = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"];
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
})();
