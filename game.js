(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  const context = canvas.getContext("2d");
  const colors = {
    ink: "#17110e",
    brass: "#a8753c",
    brassLight: "#e0b76b",
    parchment: "#f0d9aa",
    muted: "#a9916c",
  };
  const keysDown = new Set();
  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 0,
    facing: 1,
    walkTime: 0,
    grounded: false,
    jumpQueued: false,
    targetX: null,
    targetPlatform: null,
    initialized: false,
    lastRadius: 0,
    layoutCx: 0,
    layoutCy: 0,
  };
  const gravity = 1050;
  let previousFrameTime = 0;

  if (!context) {
    throw new Error("The browser could not create a 2D canvas context.");
  }

  function drawText(text, x, y, size, color, align = "left") {
    context.fillStyle = color;
    context.font = `${size}px "Segoe UI", Tahoma, sans-serif`;
    context.textAlign = align;
    context.fillText(text, x, y);
  }

  function drawGear(x, y, radius, teeth, rotation, dark = false) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);

    const gearGradient = context.createRadialGradient(0, 0, radius * 0.18, 0, 0, radius);
    gearGradient.addColorStop(0, dark ? "#59402b" : "#c08a4d");
    gearGradient.addColorStop(0.72, dark ? "#34271d" : "#8a592f");
    gearGradient.addColorStop(1, "#d4a65d");

    context.beginPath();
    for (let tooth = 0; tooth < teeth; tooth += 1) {
      const step = (Math.PI * 2) / teeth;
      const points = [
        [0, 0.82],
        [0.18, 0.82],
        [0.24, 1],
        [0.76, 1],
        [0.82, 0.82],
        [1, 0.82],
      ];
      for (const [fraction, toothRadius] of points) {
        const angle = (tooth + fraction) * step;
        const px = Math.cos(angle) * radius * toothRadius;
        const py = Math.sin(angle) * radius * toothRadius;
        if (tooth === 0 && fraction === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
    }
    context.closePath();
    context.fillStyle = gearGradient;
    context.fill();
    context.strokeStyle = colors.brassLight;
    context.lineWidth = Math.max(1, radius * 0.018);
    context.stroke();

    for (let spoke = 0; spoke < 6; spoke += 1) {
      const angle = (spoke * Math.PI) / 3;
      context.strokeStyle = dark ? "#77532f" : "#d5a45c";
      context.lineWidth = Math.max(2, radius * 0.075);
      context.beginPath();
      context.moveTo(Math.cos(angle) * radius * 0.23, Math.sin(angle) * radius * 0.23);
      context.lineTo(Math.cos(angle) * radius * 0.61, Math.sin(angle) * radius * 0.61);
      context.stroke();
    }

    context.strokeStyle = "#e0b76b";
    context.lineWidth = Math.max(1, radius * 0.025);
    context.beginPath();
    context.arc(0, 0, radius * 0.67, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#211913";
    context.beginPath();
    context.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = colors.brassLight;
    context.lineWidth = Math.max(1, radius * 0.04);
    context.beginPath();
    context.arc(0, 0, radius * 0.17, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#f4cc79";
    context.beginPath();
    context.arc(0, 0, Math.max(2, radius * 0.055), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawPlatform(x, y, width, scale) {
    context.fillStyle = "#30251b";
    context.strokeStyle = "#d09b53";
    context.lineWidth = Math.max(1, scale * 0.012);
    context.beginPath();
    context.roundRect(x, y, width, scale * 0.075, scale * 0.018);
    context.fill();
    context.stroke();
    context.fillStyle = "#b17b42";
    context.fillRect(x + scale * 0.025, y, width - scale * 0.05, scale * 0.014);

    for (const boltX of [x + scale * 0.035, x + width - scale * 0.035]) {
      context.fillStyle = "#e1b765";
      context.beginPath();
      context.arc(boltX, y + scale * 0.04, scale * 0.012, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawEscapement(x, y, scale, swing) {
    context.save();
    context.translate(x, y);
    context.rotate(swing);
    context.strokeStyle = "#e0b76b";
    context.lineWidth = Math.max(2, scale * 0.026);
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(0, -scale * 0.15);
    context.lineTo(-scale * 0.1, scale * 0.08);
    context.lineTo(-scale * 0.25, scale * 0.17);
    context.moveTo(-scale * 0.1, scale * 0.08);
    context.lineTo(scale * 0.12, scale * 0.16);
    context.stroke();

    context.fillStyle = "#c17b48";
    for (const [px, py] of [[-scale * 0.25, scale * 0.17], [scale * 0.12, scale * 0.16]]) {
      context.beginPath();
      context.arc(px, py, scale * 0.045, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }

    context.fillStyle = "#f2cb76";
    context.beginPath();
    context.arc(0, 0, scale * 0.055, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function getLayout(width, height) {
    const radius = Math.min(width * 0.41, height * 0.35, 238);
    const cx = width / 2;
    const cy = Math.max(radius + 46, Math.min(height * 0.52, height - radius - 32));
    const platforms = [
      { x: cx - radius * 0.72, y: cy + radius * 0.12, width: radius * 1.12 },
      { x: cx - radius * 0.36, y: cy + radius * 0.51, width: radius * 1.05 },
    ];
    return { cx, cy, radius, platforms };
  }

  function syncPlayerLayout(layout) {
    const lowerPlatform = layout.platforms[1];
    player.size = Math.max(12, Math.min(21, layout.radius * 0.14));

    if (!player.initialized) {
      player.x = lowerPlatform.x + lowerPlatform.width * 0.42;
      player.y = lowerPlatform.y;
      player.grounded = true;
      player.initialized = true;
    } else if (
      Math.abs(player.lastRadius - layout.radius) > 0.5 ||
      Math.abs(player.layoutCx - layout.cx) > 0.5 ||
      Math.abs(player.layoutCy - layout.cy) > 0.5
    ) {
      const ratio = layout.radius / player.lastRadius;
      player.x = layout.cx + (player.x - player.layoutCx) * ratio;
      player.y = layout.cy + (player.y - player.layoutCy) * ratio;
      player.vx *= ratio;
      player.vy *= ratio;
      if (player.targetX !== null) {
        player.targetX = layout.cx + (player.targetX - player.layoutCx) * ratio;
      }
      if (player.targetPlatform) {
        player.targetPlatform = {
          x: layout.cx + (player.targetPlatform.x - player.layoutCx) * ratio,
          y: layout.cy + (player.targetPlatform.y - player.layoutCy) * ratio,
          width: player.targetPlatform.width * ratio,
        };
      }
    }

    player.lastRadius = layout.radius;
    player.layoutCx = layout.cx;
    player.layoutCy = layout.cy;
  }

  function updatePlayer(deltaTime, layout) {
    syncPlayerLayout(layout);
    const dt = Math.min(deltaTime, 0.035);
    const moveSpeed = player.size * 8.5;
    const left = keysDown.has("arrowleft") || keysDown.has("a");
    const right = keysDown.has("arrowright") || keysDown.has("d");
    const direction = Number(right) - Number(left);

    if (direction !== 0) {
      player.targetX = null;
      player.targetPlatform = null;
      player.vx = direction * moveSpeed;
      player.facing = direction;
    } else if (player.targetX !== null) {
      const distance = player.targetX - player.x;
      if (Math.abs(distance) < player.size * 0.2) {
        player.vx = 0;
        if (player.grounded && player.targetPlatform === null) player.targetX = null;
      } else {
        player.vx = Math.sign(distance) * moveSpeed;
        player.facing = Math.sign(distance);
      }
    } else {
      player.vx = 0;
    }

    const autoJump =
      player.targetPlatform &&
      player.targetPlatform.y < player.y - player.size * 0.5 &&
      Math.abs(player.targetX - player.x) < player.size * 5.5;
    if (player.grounded && (player.jumpQueued || autoJump)) {
      const rise = player.targetPlatform ? player.y - player.targetPlatform.y : 0;
      const jumpHeight = Math.max(player.size * 5.2, rise + player.size * 1.8);
      player.vy = -Math.sqrt(2 * gravity * jumpHeight);
      player.grounded = false;
      player.jumpQueued = false;
    }

    const previousY = player.y;
    if (!player.grounded) {
      player.vy += gravity * dt;
      player.y += player.vy * dt;
    }
    player.x += player.vx * dt;

    const minX = layout.cx - layout.radius * 0.77 + player.size * 0.5;
    const maxX = layout.cx + layout.radius * 0.77 - player.size * 0.5;
    player.x = Math.max(minX, Math.min(maxX, player.x));
    if (
      player.grounded &&
      !layout.platforms.some(
        (platform) =>
          Math.abs(player.y - platform.y) < 1 &&
          player.x >= platform.x + player.size * 0.25 &&
          player.x <= platform.x + platform.width - player.size * 0.25,
      )
    ) {
      player.grounded = false;
    }

    if (!player.grounded && player.vy >= 0) {
      const platform = layout.platforms.find(
        (candidate) =>
          previousY <= candidate.y &&
          player.y >= candidate.y &&
          player.x >= candidate.x + player.size * 0.25 &&
          player.x <= candidate.x + candidate.width - player.size * 0.25,
      );
      if (platform) {
        player.y = platform.y;
        player.vy = 0;
        player.grounded = true;
        if (player.targetPlatform && Math.abs(platform.y - player.targetPlatform.y) < 1) {
          player.targetPlatform = null;
          player.targetX = null;
        }
      }
    }

    if (player.y > layout.cy + layout.radius * 0.82) {
      const lower = layout.platforms[1];
      player.x = lower.x + lower.width * 0.42;
      player.y = lower.y;
      player.vy = 0;
      player.grounded = true;
      player.targetX = null;
      player.targetPlatform = null;
    }

    if (player.grounded && Math.abs(player.vx) > 1) {
      player.walkTime += dt * 11;
    }
  }

  function drawPlayer() {
    const size = player.size;
    const stride = player.grounded ? Math.sin(player.walkTime) * 0.2 : -0.15;

    context.save();
    context.translate(player.x, player.y);
    context.fillStyle = "rgba(0,0,0,.42)";
    context.beginPath();
    context.ellipse(0, size * 0.06, size * 0.46, size * 0.11, 0, 0, Math.PI * 2);
    context.fill();

    context.scale(player.facing, 1);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#39251a";
    context.lineWidth = size * 0.17;
    context.beginPath();
    context.moveTo(-size * 0.13, -size * 0.55);
    context.lineTo(-size * (0.17 + stride), -size * 0.2);
    context.lineTo(-size * (0.2 + stride), -size * 0.05);
    context.moveTo(size * 0.13, -size * 0.55);
    context.lineTo(size * (0.17 - stride), -size * 0.2);
    context.lineTo(size * (0.2 - stride), -size * 0.05);
    context.stroke();

    context.strokeStyle = "#c17b48";
    context.lineWidth = size * 0.12;
    context.beginPath();
    context.moveTo(-size * 0.24, -size * 0.99);
    context.lineTo(-size * (0.37 + stride * 0.4), -size * 0.67);
    context.moveTo(size * 0.24, -size * 0.99);
    context.lineTo(size * (0.37 - stride * 0.4), -size * 0.67);
    context.stroke();

    context.fillStyle = "#70472d";
    context.beginPath();
    context.moveTo(-size * 0.31, -size * 1.08);
    context.lineTo(size * 0.31, -size * 1.08);
    context.lineTo(size * 0.24, -size * 0.49);
    context.lineTo(0, -size * 0.41);
    context.lineTo(-size * 0.24, -size * 0.49);
    context.closePath();
    context.fill();
    context.strokeStyle = "#e0b76b";
    context.lineWidth = size * 0.045;
    context.stroke();

    context.fillStyle = "#e1b765";
    context.beginPath();
    context.arc(0, -size * 1.37, size * 0.25, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#b65f3e";
    context.beginPath();
    context.arc(0, -size * 1.37, size * 0.18, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#2c2420";
    context.beginPath();
    context.roundRect(-size * 0.29, -size * 1.55, size * 0.58, size * 0.1, size * 0.04);
    context.fill();
    context.fillStyle = "#c08a4d";
    context.beginPath();
    context.roundRect(-size * 0.2, -size * 1.69, size * 0.4, size * 0.17, size * 0.04);
    context.fill();

    context.fillStyle = "#7ec2b8";
    context.beginPath();
    context.arc(size * 0.08, -size * 1.38, size * 0.055, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#f3d98d";
    context.beginPath();
    context.arc(0, -size * 0.91, size * 0.045, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawScene(width, height, time) {
    context.clearRect(0, 0, width, height);
    context.fillStyle = colors.ink;
    context.fillRect(0, 0, width, height);

    const backdrop = context.createRadialGradient(
      width * 0.5,
      height * 0.5,
      20,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8,
    );
    backdrop.addColorStop(0, "#49321e");
    backdrop.addColorStop(0.55, "#261b14");
    backdrop.addColorStop(1, "#100d0b");
    context.fillStyle = backdrop;
    context.fillRect(0, 0, width, height);

    const compact = width < 600 || height < 480;
    const { cx, cy, radius, platforms } = getLayout(width, height);

    context.strokeStyle = "rgb(224 183 107 / 30%)";
    context.lineWidth = 1;
    context.strokeRect(14, 14, width - 28, height - 28);
    drawText("THE THERMOPILE", 28, compact ? 32 : 38, compact ? 13 : 16, colors.parchment);
    drawText(
      "POCKETWATCH  /  CALIBRE XVIII",
      width - 28,
      compact ? 32 : 38,
      compact ? 8 : 10,
      colors.muted,
      "right",
    );

    const caseGradient = context.createRadialGradient(
      cx - radius * 0.35,
      cy - radius * 0.45,
      radius * 0.1,
      cx,
      cy,
      radius * 1.15,
    );
    caseGradient.addColorStop(0, "#d4a65d");
    caseGradient.addColorStop(0.6, "#754621");
    caseGradient.addColorStop(0.83, "#d4aa62");
    caseGradient.addColorStop(1, "#4e321f");
    context.fillStyle = caseGradient;
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#f0ca7a";
    context.lineWidth = Math.max(2, radius * 0.025);
    context.beginPath();
    context.arc(cx, cy, radius * 0.91, 0, Math.PI * 2);
    context.stroke();

    const faceGradient = context.createRadialGradient(
      cx,
      cy - radius * 0.3,
      radius * 0.08,
      cx,
      cy,
      radius * 0.9,
    );
    faceGradient.addColorStop(0, "#34302a");
    faceGradient.addColorStop(0.7, "#211c18");
    faceGradient.addColorStop(1, "#14110f");
    context.fillStyle = faceGradient;
    context.beginPath();
    context.arc(cx, cy, radius * 0.88, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.beginPath();
    context.arc(cx, cy, radius * 0.875, 0, Math.PI * 2);
    context.clip();

    for (let mark = 0; mark < 60; mark += 1) {
      const angle = (mark / 60) * Math.PI * 2 - Math.PI / 2;
      const outer = radius * 0.86;
      const inner = mark % 5 === 0 ? radius * 0.79 : radius * 0.83;
      context.strokeStyle = mark % 5 === 0 ? "#d2a35e" : "rgba(210,163,94,.42)";
      context.lineWidth = mark % 5 === 0 ? 2 : 1;
      context.beginPath();
      context.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      context.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      context.stroke();
    }

    drawText("HORA", cx, cy - radius * 0.62, radius * 0.065, colors.brassLight, "center");
    drawText("THERMOPILE  /  No. 07", cx, cy - radius * 0.54, radius * 0.034, colors.muted, "center");

    const upperGear = { x: cx + radius * 0.43, y: cy - radius * 0.36, r: radius * 0.19 };
    const mainGear = { x: cx - radius * 0.31, y: cy - radius * 0.03, r: radius * 0.3 };
    const lowerGear = { x: cx + radius * 0.4, y: cy + radius * 0.31, r: radius * 0.2 };
    const escapeGear = { x: cx + radius * 0.08, y: cy - radius * 0.27, r: radius * 0.115 };

    drawGear(upperGear.x, upperGear.y, upperGear.r, 16, -time * 0.00018, true);
    drawGear(mainGear.x, mainGear.y, mainGear.r, 24, time * 0.00011);
    drawGear(lowerGear.x, lowerGear.y, lowerGear.r, 18, -time * 0.00015, true);
    drawGear(escapeGear.x, escapeGear.y, escapeGear.r, 12, time * 0.00024);

    drawPlatform(platforms[0].x, platforms[0].y, platforms[0].width, radius);
    drawPlatform(platforms[1].x, platforms[1].y, platforms[1].width, radius);

    context.strokeStyle = "#b68149";
    context.lineWidth = Math.max(1, radius * 0.025);
    context.beginPath();
    context.moveTo(cx - radius * 0.38, cy + radius * 0.12);
    context.lineTo(cx - radius * 0.38, cy + radius * 0.51);
    context.moveTo(cx + radius * 0.43, cy + radius * 0.12);
    context.lineTo(cx + radius * 0.43, cy + radius * 0.51);
    context.stroke();

    drawEscapement(
      escapeGear.x - radius * 0.12,
      escapeGear.y - radius * 0.08,
      radius * 0.58,
      Math.sin(time * 0.003) * 0.18,
    );
    context.restore();

    for (let bolt = 0; bolt < 12; bolt += 1) {
      const angle = (bolt / 12) * Math.PI * 2;
      const bx = cx + Math.cos(angle) * radius * 0.955;
      const by = cy + Math.sin(angle) * radius * 0.955;
      context.fillStyle = "#291b12";
      context.beginPath();
      context.arc(bx, by, radius * 0.025, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#e6bd70";
      context.lineWidth = 1;
      context.stroke();
      context.beginPath();
      context.moveTo(bx - radius * 0.01, by);
      context.lineTo(bx + radius * 0.01, by);
      context.stroke();
    }

    context.strokeStyle = "rgba(235,194,116,.22)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(cx, cy, radius * 0.985, 0, Math.PI * 2);
    context.stroke();
    drawPlayer();
    drawText(
      "A/D OR ARROWS MOVE  /  SPACE JUMP  /  CLICK TO MOVE",
      cx,
      height - 18,
      compact ? 7 : 9,
      colors.muted,
      "center",
    );
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const layout = getLayout(bounds.width, bounds.height);
    syncPlayerLayout(layout);
    drawScene(bounds.width, bounds.height, performance.now());
  }

  function animate(time) {
    const bounds = canvas.getBoundingClientRect();
    const dt = previousFrameTime ? (time - previousFrameTime) / 1000 : 0;
    previousFrameTime = time;
    updatePlayer(dt, getLayout(bounds.width, bounds.height));
    drawScene(bounds.width, bounds.height, time);
    window.requestAnimationFrame(animate);
  }

  function platformAtPoint(point, layout) {
    return layout.platforms.reduce((best, platform) => {
      const horizontalGap = Math.max(platform.x - point.x, 0, point.x - (platform.x + platform.width));
      const score = Math.abs(point.y - platform.y) + horizontalGap * 0.65;
      return !best || score < best.score ? { platform, score } : best;
    }, null).platform;
  }

  canvas.addEventListener("pointerdown", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const point = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
    const layout = getLayout(bounds.width, bounds.height);
    syncPlayerLayout(layout);
    const platform = platformAtPoint(point, layout);
    const margin = player.size * 0.6;
    player.targetPlatform = platform;
    player.targetX = Math.max(
      platform.x + margin,
      Math.min(platform.x + platform.width - margin, point.x),
    );
    canvas.focus();
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "a", "d", "arrowup", "w", " "].includes(key)) {
      event.preventDefault();
    }
    if (["arrowleft", "arrowright", "a", "d"].includes(key)) {
      keysDown.add(key);
      player.targetX = null;
      player.targetPlatform = null;
    }
    if (["arrowup", "w", " "].includes(key) && !event.repeat) {
      player.jumpQueued = true;
      player.targetPlatform = null;
      player.targetX = null;
    }
  });

  window.addEventListener("keyup", (event) => {
    keysDown.delete(event.key.toLowerCase());
  });
  window.addEventListener("blur", () => keysDown.clear());
  window.addEventListener("resize", resizeCanvas);
  window.requestAnimationFrame(animate);
  resizeCanvas();
})();
