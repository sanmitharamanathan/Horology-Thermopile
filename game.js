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
    targetEmberId: null,
    initialized: false,
    dragging: false,
    dragPointerId: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    lastRadius: 0,
    layoutCx: 0,
    layoutCy: 0,
    hazardCooldown: 0,
    integrity: 3,
    maxIntegrity: 3,
  };
  const currentLevel = {
    number: 1,
    name: "POCKETWATCH INTERIOR",
    subtitle: "LEVEL 1  /  CALIBRE XVIII",
    completed: false,
    failed: false,
    failureReason: "",
  };
  const thermopile = {
    connected: true,
    hotCelsius: 78,
    coldCelsius: 24,
    gradientCelsius: 54,
    outputMilliwatts: 0,
  };
  const energyStorage = {
    capacityMillijoules: 300,
    storedMillijoules: 0,
    totalHarvestedMillijoules: 0,
    thermopileHarvestedMillijoules: 0,
    emberHarvestedMillijoules: 0,
    overflowMillijoules: 0,
    availablePowerMilliwatts: 0,
    peakPowerMilliwatts: 0,
  };
  const ambientTemperature = 24;
  const slippingCoils = [
    {
      id: "coil-upper",
      platformIndex: 0,
      phase: 0,
      speed: 1.35,
      x: 0,
      y: 0,
      radius: 10,
      slipping: false,
    },
    {
      id: "coil-lower",
      platformIndex: 1,
      phase: Math.PI,
      speed: 1.6,
      x: 0,
      y: 0,
      radius: 10,
      slipping: false,
    },
  ];
  const auxiliaryDoors = [
    {
      id: "aux-west",
      label: "AUX WEST",
      platformIndex: 0,
      platformOffset: 0.14,
      requiredMillijoules: 40,
      openAmount: 0,
      activated: false,
    },
    {
      id: "aux-east",
      label: "AUX EAST",
      platformIndex: 1,
      platformOffset: 0.86,
      requiredMillijoules: 90,
      openAmount: 0,
      activated: false,
    },
  ];
  const emberCapacity = 0.28;
  const emberCollectionFraction = 0.32;
  const embers = [
    {
      id: "mainspring",
      label: "SPRING",
      platformIndex: 1,
      platformOffset: 0.23,
      initialCelsius: 146,
      temperatureCelsius: 146,
      coolingRate: 1.8,
    },
    {
      id: "pallet",
      label: "PALLET",
      platformIndex: 0,
      platformOffset: 0.17,
      initialCelsius: 118,
      temperatureCelsius: 118,
      coolingRate: 2.3,
    },
    {
      id: "balance",
      label: "BALANCE",
      platformIndex: 0,
      platformOffset: 0.82,
      initialCelsius: 92,
      temperatureCelsius: 92,
      coolingRate: 1.4,
    },
  ];
  const gravity = 1050;
  const gravityState = {
    directionIndex: 0, // 0: Down, 1: Left (90° CW), 2: Up (180° CW), 3: Right (270° CW)
    actionCount: 0,
    actionsPerRotation: 5,
    vectors: [
      { x: 0, y: 1, label: "DOWN" },
      { x: -1, y: 0, label: "LEFT" },
      { x: 0, y: -1, label: "UP" },
      { x: 1, y: 0, label: "RIGHT" },
    ],
  };

  function getGravityVector() {
    if (currentLevel.number !== 2) return gravityState.vectors[0];
    return gravityState.vectors[gravityState.directionIndex];
  }

  function registerPlayerAction() {
    if (currentLevel.number !== 2) return;
    gravityState.actionCount += 1;
    if (gravityState.actionCount % gravityState.actionsPerRotation === 0) {
      gravityState.directionIndex = (gravityState.directionIndex + 1) % 4;
      player.grounded = false;
    }
  }
  const minimumGradient = 6;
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
    const platforms =
      currentLevel.number === 2
        ? [
            { x: cx - radius * 0.72, y: cy + radius * 0.12, width: radius * 1.12 },
            { x: cx - radius * 0.36, y: cy + radius * 0.51, width: radius * 1.05 },
            { x: cx - radius * 0.28, y: cy - radius * 0.28, width: radius * 0.78 },
          ]
        : [
            { x: cx - radius * 0.72, y: cy + radius * 0.12, width: radius * 1.12 },
            { x: cx - radius * 0.36, y: cy + radius * 0.51, width: radius * 1.05 },
          ];
    const thermalNodes =
      currentLevel.number === 2
        ? {
            hot: { x: cx - radius * 0.58, y: cy + radius * 0.11 },
            cold: { x: cx + radius * 0.58, y: cy - radius * 0.18 },
            extraHot: { x: cx - radius * 0.18, y: cy - radius * 0.29 },
            extraCold: { x: cx + radius * 0.42, y: cy + radius * 0.49 },
          }
        : {
            hot: { x: cx - radius * 0.58, y: cy + radius * 0.11 },
            cold: { x: cx + radius * 0.58, y: cy - radius * 0.18 },
          };
    return { cx, cy, radius, platforms, thermalNodes };
  }

  function getPlayerBounds(x = player.x, y = player.y) {
    const halfWidth = player.size * 0.45;
    return {
      left: x - halfWidth,
      right: x + halfWidth,
      top: y - player.size * 1.69,
      bottom: y,
    };
  }

  function overlapsPlatformHorizontally(bounds, platform) {
    return bounds.right > platform.x && bounds.left < platform.x + platform.width;
  }

  function playerHasPlatformSupport(layout) {
    const bounds = getPlayerBounds();
    return layout.platforms.some(
      (platform) =>
        Math.abs(player.y - platform.y) < 1 &&
        overlapsPlatformHorizontally(bounds, platform),
    );
  }

  function clampPlayerToWatch(layout) {
    const bounds = getPlayerBounds();
    const centerX = (bounds.left + bounds.right) / 2;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const halfWidth = (bounds.right - bounds.left) / 2;
    const halfHeight = (bounds.bottom - bounds.top) / 2;
    const safeRadius = layout.radius * 0.875 - Math.hypot(halfWidth, halfHeight);
    const dx = centerX - layout.cx;
    const dy = centerY - layout.cy;
    const distance = Math.hypot(dx, dy);

    if (distance <= safeRadius) return null;

    const normalX = distance > 0 ? dx / distance : 0;
    const normalY = distance > 0 ? dy / distance : 1;
    const clippedX = layout.cx + normalX * safeRadius;
    const clippedY = layout.cy + normalY * safeRadius;
    player.x += clippedX - centerX;
    player.y += clippedY - centerY;

    const outwardSpeed = player.vx * normalX + player.vy * normalY;
    if (outwardSpeed > 0) {
      player.vx -= outwardSpeed * normalX;
      player.vy -= outwardSpeed * normalY;
    }

    return { normalX, normalY, outwardSpeed };
  }

  function placeOnLowerPlatform(layout) {
    const platform = layout.platforms[1];
    const halfWidth = player.size * 0.45;
    player.x = Math.max(
      platform.x + halfWidth,
      Math.min(platform.x + platform.width - halfWidth, player.x),
    );
    player.y = platform.y;
    player.initialized = false;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.targetX = null;
    player.targetPlatform = null;
    player.targetEmberId = null;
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
      player.dragOffsetX *= ratio;
      player.dragOffsetY *= ratio;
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
    if (player.dragging) return;

    const dt = Math.min(deltaTime, 0.035);
    const moveSpeed = player.size * 8.5;
    const gVec = getGravityVector();
    const isHorizontalGravity = gVec.x !== 0;
    const left = keysDown.has("arrowleft") || keysDown.has("a");
    const right = keysDown.has("arrowright") || keysDown.has("d");
    const direction = Number(right) - Number(left);

    if (direction !== 0) {
      player.targetX = null;
      player.targetPlatform = null;
      player.targetEmberId = null;
      if (isHorizontalGravity) {
        player.vy = direction * moveSpeed;
      } else {
        player.vx = direction * moveSpeed;
      }
      player.facing = direction;
    } else if (player.targetX !== null && !isHorizontalGravity) {
      const distance = player.targetX - player.x;
      if (Math.abs(distance) < player.size * 0.2) {
        player.initialized = false;
    player.vx = 0;
        if (player.grounded && player.targetPlatform === null) player.targetX = null;
      } else {
        player.vx = Math.sign(distance) * moveSpeed;
        player.facing = Math.sign(distance);
      }
    } else if (isHorizontalGravity) {
      player.vy = 0;
    } else {
      player.initialized = false;
    player.vx = 0;
    }

    const autoJump =
      !isHorizontalGravity &&
      player.targetPlatform &&
      player.targetPlatform.y < player.y - player.size * 0.5 &&
      Math.abs(player.targetX - player.x) < player.size * 5.5;
    if (player.grounded && (player.jumpQueued || autoJump)) {
      const rise = player.targetPlatform ? player.y - player.targetPlatform.y : 0;
      const jumpHeight = Math.max(player.size * 5.2, rise + player.size * 1.8);
      const jumpSpeed = Math.sqrt(2 * gravity * jumpHeight);
      player.vx -= gVec.x * jumpSpeed;
      player.vy -= gVec.y * jumpSpeed;
      player.grounded = false;
      player.jumpQueued = false;
      registerPlayerAction();
    }

    const previousBounds = getPlayerBounds();
    player.x += player.vx * dt;
    if (isHorizontalGravity || !player.grounded) {
      if (!player.grounded) {
        player.vx += gVec.x * gravity * dt;
        player.vy += gVec.y * gravity * dt;
      }
      player.y += player.vy * dt;
    }

    const currentBounds = getPlayerBounds();
    if (!player.grounded && gVec.y > 0 && player.vy >= 0) {
      const platform = layout.platforms.find((candidate) => {
        const platformTop = candidate.y;
        return (
          previousBounds.bottom <= platformTop &&
          currentBounds.bottom >= platformTop &&
          overlapsPlatformHorizontally(currentBounds, candidate)
        );
      });
      if (platform) {
        player.y = platform.y;
        player.vy = 0;
        player.grounded = true;
        if (player.targetPlatform && Math.abs(platform.y - player.targetPlatform.y) < 1) {
          player.targetPlatform = null;
          if (player.targetEmberId === null) player.targetX = null;
        }
      }
    } else if (!player.grounded && gVec.y < 0 && player.vy <= 0) {
      const platform = layout.platforms.find((candidate) => {
        const platformBottom = candidate.y;
        return (
          previousBounds.top >= platformBottom &&
          currentBounds.top <= platformBottom &&
          overlapsPlatformHorizontally(currentBounds, candidate)
        );
      });
      if (platform) {
        player.y = platform.y + player.size * 1.69;
        player.vy = 0;
        player.grounded = true;
      }
    }

    if (player.grounded && !playerHasPlatformSupport(layout)) {
      player.grounded = false;
    }

    const boundary = clampPlayerToWatch(layout);
    if (boundary && boundary.normalY > 0.72 && boundary.outwardSpeed > 0) {
      placeOnLowerPlatform(layout);
    }

    if (player.grounded && Math.abs(player.vx) > 1) {
      player.walkTime += dt * 11;
    }

    if (player.targetEmberId !== null) {
      const target = embers.find((ember) => ember.id === player.targetEmberId);
      if (!target || !isEmberAvailable(target)) {
        player.targetEmberId = null;
        player.targetX = null;
        player.targetPlatform = null;
      } else if (isPlayerNearEmber(player, target, layout)) {
        collectEmber(target);
      }
    }
  }

  function updateThermopile(deltaTime, time) {
    const beat = Math.sin(time * 0.002);
    thermopile.hotCelsius = 78 + beat * 5.5;
    thermopile.coldCelsius = 24 + Math.sin(time * 0.0011 + 1) * 2;
    thermopile.gradientCelsius = thermopile.hotCelsius - thermopile.coldCelsius;

    const primaryOutput =
      thermopile.connected && thermopile.gradientCelsius > minimumGradient
        ? (thermopile.gradientCelsius - minimumGradient) * 0.075
        : 0;
    const secondaryGradient =
      currentLevel.number === 2
        ? thermopile.hotCelsius + 6 - (thermopile.coldCelsius - 2)
        : 0;
    const secondaryOutput =
      currentLevel.number === 2 && thermopile.connected && secondaryGradient > minimumGradient
        ? (secondaryGradient - minimumGradient) * 0.055
        : 0;
    thermopile.outputMilliwatts = primaryOutput + secondaryOutput;
    energyStorage.availablePowerMilliwatts = thermopile.outputMilliwatts;
    energyStorage.peakPowerMilliwatts = Math.max(
      energyStorage.peakPowerMilliwatts,
      energyStorage.availablePowerMilliwatts,
    );
    recordHarvest(
      thermopile.outputMilliwatts * Math.min(Math.max(deltaTime, 0), 0.05),
      "thermopile",
    );
  }

  function recordHarvest(millijoules, source) {
    if (!Number.isFinite(millijoules) || millijoules <= 0) return;

    const accepted = Math.min(
      millijoules,
      energyStorage.capacityMillijoules - energyStorage.storedMillijoules,
    );
    energyStorage.storedMillijoules += accepted;
    energyStorage.totalHarvestedMillijoules += millijoules;
    energyStorage.overflowMillijoules += millijoules - accepted;

    if (source === "thermopile") {
      energyStorage.thermopileHarvestedMillijoules += millijoules;
    } else if (source === "ember") {
      energyStorage.emberHarvestedMillijoules += millijoules;
    } else {
      throw new Error(`Unknown energy source: ${source}`);
    }
  }

  function getEmberPosition(ember, layout) {
    const platform = layout.platforms[ember.platformIndex];
    return {
      x: platform.x + platform.width * ember.platformOffset,
      y: platform.y - layout.radius * 0.035,
    };
  }

  function getEmberEnergy(ember) {
    return Math.max(0, ember.temperatureCelsius - ambientTemperature) * emberCapacity;
  }

  function isEmberAvailable(ember) {
    return ember.temperatureCelsius > ambientTemperature + 4 && getEmberEnergy(ember) > 0.5;
  }

  function isPlayerNearEmber(actor, ember, layout) {
    if (!actor.grounded) return false;
    const position = getEmberPosition(ember, layout);
    return (
      Math.abs(actor.y - position.y) <= actor.size * 1.2 &&
      Math.abs(actor.x - position.x) <= actor.size * 2.7
    );
  }

  function collectEmber(ember) {
    if (!isEmberAvailable(ember)) return false;
    const collected = getEmberEnergy(ember) * emberCollectionFraction;
    ember.temperatureCelsius -= collected / emberCapacity;
    recordHarvest(collected, "ember");
    registerPlayerAction();
    player.targetEmberId = null;
    player.targetPlatform = null;
    player.targetX = null;
    player.initialized = false;
    player.vx = 0;
    return true;
  }

  function updateAuxiliaryDoors(deltaTime) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    for (const door of auxiliaryDoors) {
      if (energyStorage.totalHarvestedMillijoules >= door.requiredMillijoules) {
        door.activated = true;
      }
      const target = door.activated ? 1 : 0;
      if (door.openAmount < target) {
        door.openAmount = Math.min(target, door.openAmount + dt * 1.8);
      }
    }
    if (
      !currentLevel.completed &&
      auxiliaryDoors.length > 0 &&
      auxiliaryDoors.every((door) => door.activated && door.openAmount >= 0.99)
    ) {
      currentLevel.completed = true;
    }
  }

  function drawAuxiliaryDoors(layout, time) {
    for (const door of auxiliaryDoors) {
      const platform = layout.platforms[door.platformIndex];
      const doorWidth = Math.max(22, layout.radius * 0.13);
      const doorHeight = Math.max(30, layout.radius * 0.19);
      const x = platform.x + platform.width * door.platformOffset - doorWidth / 2;
      const y = platform.y - doorHeight;

      context.save();
      context.fillStyle = "#16110e";
      context.fillRect(x, y, doorWidth, doorHeight);

      if (door.openAmount > 0.02) {
        const pulse = 0.85 + Math.sin(time * 0.004) * 0.15;
        const innerGlow = context.createRadialGradient(
          x + doorWidth / 2,
          y + doorHeight * 0.55,
          2,
          x + doorWidth / 2,
          y + doorHeight * 0.55,
          doorHeight * 0.7,
        );
        innerGlow.addColorStop(0, `rgba(255, 206, 112, ${0.75 * door.openAmount * pulse})`);
        innerGlow.addColorStop(1, "rgba(255, 132, 62, 0)");
        context.fillStyle = innerGlow;
        context.fillRect(x + 2, y + 2, doorWidth - 4, doorHeight - 2);
      }

      const panelWidth = (doorWidth / 2) * (1 - door.openAmount * 0.88);
      context.fillStyle = door.activated ? "#6d502b" : "#4a3520";
      context.fillRect(x + 1, y + 1, panelWidth, doorHeight - 2);
      context.fillRect(x + doorWidth - panelWidth - 1, y + 1, panelWidth, doorHeight - 2);

      context.strokeStyle = door.activated ? "#f0ca7a" : "#8f6a3b";
      context.lineWidth = 1.5;
      context.strokeRect(x, y, doorWidth, doorHeight);

      const statusText = door.activated ? "OPEN" : `${door.requiredMillijoules}mJ`;
      drawText(
        statusText,
        x + doorWidth / 2,
        y - 6,
        Math.max(7, layout.radius * 0.036),
        door.activated ? "#f4c86a" : colors.muted,
        "center",
      );
      context.restore();
    }
  }

  function updateSlippingCoils(deltaTime, layout, time) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    if (player.hazardCooldown > 0) {
      player.hazardCooldown = Math.max(0, player.hazardCooldown - dt);
    }

    const bounds = getPlayerBounds();
    const playerCx = (bounds.left + bounds.right) / 2;
    const playerCy = (bounds.top + bounds.bottom) / 2;

    for (const coil of slippingCoils) {
      const platform = layout.platforms[coil.platformIndex];
      coil.phase += dt * coil.speed;
      const t = 0.5 + 0.42 * Math.sin(coil.phase);
      coil.x = platform.x + platform.width * t;
      coil.y = platform.y - layout.radius * 0.04;
      coil.radius = Math.max(8, layout.radius * 0.042);
      coil.slipping = Math.abs(Math.cos(coil.phase)) > 0.55;

      if (coil.slipping && !player.dragging && (!player.hazardCooldown || player.hazardCooldown <= 0)) {
        const dx = playerCx - coil.x;
        const dy = playerCy - coil.y;
        const hitDist = coil.radius + player.size * 0.55;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          const knockDir = dx >= 0 ? 1 : -1;
          player.vx = knockDir * player.size * 11;
          player.vy = -player.size * 7;
          player.grounded = false;
          player.targetX = null;
          player.targetPlatform = null;
          player.targetEmberId = null;
          player.hazardCooldown = 0.85;
          player.integrity = Math.max(0, player.integrity - 1);
          if (player.integrity === 0 && !currentLevel.completed) {
            currentLevel.failed = true;
            currentLevel.failureReason = "EXPLORER INTEGRITY DEPLETED BY SLIPPING COIL";
          }
        }
      }
    }
  }

  function drawSlippingCoils(layout, time) {
    for (const coil of slippingCoils) {
      context.save();
      context.translate(coil.x, coil.y);
      context.rotate(coil.phase * 3.5);

      if (coil.slipping) {
        const glow = context.createRadialGradient(0, 0, 2, 0, 0, coil.radius * 1.9);
        glow.addColorStop(0, "rgba(255, 110, 54, 0.55)");
        glow.addColorStop(1, "rgba(255, 110, 54, 0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(0, 0, coil.radius * 1.9, 0, Math.PI * 2);
        context.fill();
      }

      context.strokeStyle = coil.slipping ? "#ff8c42" : "#b88a4c";
      context.lineWidth = 2;
      context.beginPath();
      for (let a = 0; a < Math.PI * 4.5; a += 0.35) {
        const r = (a / (Math.PI * 4.5)) * coil.radius;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (a === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.stroke();
      context.restore();

      if (coil.slipping) {
        drawText(
          "SLIP!",
          coil.x,
          coil.y - coil.radius - 6,
          Math.max(7, layout.radius * 0.032),
          "#ff9b54",
          "center",
        );
      }
    }
  }

  function coolEmbers(deltaTime) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    for (const ember of embers) {
      ember.temperatureCelsius = Math.max(
        ambientTemperature,
        ember.temperatureCelsius - ember.coolingRate * dt,
      );
    }
  }

  function findNearbyEmber(layout) {
    if (!player.grounded) return null;
    return (
      embers
        .filter((ember) => isEmberAvailable(ember) && isPlayerNearEmber(player, ember, layout))
        .sort((a, b) => {
          const positionA = getEmberPosition(a, layout);
          const positionB = getEmberPosition(b, layout);
          return Math.abs(player.x - positionA.x) - Math.abs(player.x - positionB.x);
        })[0] || null
    );
  }

  function findEmberAtPoint(point, layout) {
    return embers.find((ember) => {
      if (!isEmberAvailable(ember)) return false;
      const position = getEmberPosition(ember, layout);
      return Math.hypot(point.x - position.x, point.y - position.y) <= layout.radius * 0.13;
    });
  }

  function drawEmbers(layout, time) {
    for (const ember of embers) {
      const position = getEmberPosition(ember, layout);
      const heat = Math.max(
        0,
        Math.min(
          1,
          (ember.temperatureCelsius - ambientTemperature) /
            (ember.initialCelsius - ambientTemperature),
        ),
      );
      const pulse = 0.88 + Math.sin(time * 0.012 + ember.platformOffset * 12) * 0.12;
      const glowRadius = layout.radius * 0.14 * heat * pulse;

      if (glowRadius > 0.5) {
        const glow = context.createRadialGradient(
          position.x,
          position.y,
          1,
          position.x,
          position.y,
          glowRadius,
        );
        glow.addColorStop(0, `rgba(255,132,62,${0.5 * heat})`);
        glow.addColorStop(1, "rgba(255,86,32,0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(position.x, position.y, glowRadius, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = "#241913";
      context.beginPath();
      context.ellipse(position.x, position.y + layout.radius * 0.025, layout.radius * 0.052, layout.radius * 0.03, 0, 0, Math.PI * 2);
      context.fill();
      if (heat > 0.02) {
        context.fillStyle = `rgba(255,${Math.round(92 + heat * 74)},${Math.round(38 + heat * 12)},${heat})`;
        context.beginPath();
        context.moveTo(position.x, position.y + layout.radius * 0.02);
        context.quadraticCurveTo(
          position.x - layout.radius * 0.045,
          position.y - layout.radius * 0.045 * heat,
          position.x,
          position.y - layout.radius * 0.09 * heat,
        );
        context.quadraticCurveTo(
          position.x + layout.radius * 0.04,
          position.y - layout.radius * 0.035 * heat,
          position.x,
          position.y + layout.radius * 0.02,
        );
        context.fill();
      }

      const temperatureLabel =
        heat > 0.04
          ? `${ember.label} ${ember.temperatureCelsius.toFixed(0)}°C`
          : `${ember.label} COOL`;
      drawText(
        temperatureLabel,
        position.x,
        position.y - layout.radius * 0.09,
        Math.max(6, layout.radius * 0.043),
        heat > 0.04 ? "#f5bd71" : colors.muted,
        "center",
      );
    }
  }

  function drawEmberPrompt(layout) {
    const ember = findNearbyEmber(layout);
    if (!ember) return;
    const energy = getEmberEnergy(ember) * emberCollectionFraction;
    drawText(
      `E  COLLECT +${energy.toFixed(1)} mJ`,
      player.x,
      player.y - player.size * 1.95,
      Math.max(7, player.size * 0.52),
      "#ffe4a3",
      "center",
    );
  }

  function drawThermalNode(node, label, temperature, tint, radius) {
    const glow = context.createRadialGradient(node.x, node.y, 1, node.x, node.y, radius * 0.16);
    glow.addColorStop(0, tint);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(node.x, node.y, radius * 0.16, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#1c1510";
    context.strokeStyle = tint;
    context.lineWidth = Math.max(1.5, radius * 0.025);
    context.beginPath();
    context.arc(node.x, node.y, radius * 0.075, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = tint;
    context.beginPath();
    context.arc(node.x, node.y, radius * 0.035, 0, Math.PI * 2);
    context.fill();

    const labelOnRight = label === "HOT";
    drawText(
      `${label} ${temperature.toFixed(0)}°C`,
      node.x + (labelOnRight ? radius * 0.1 : -radius * 0.1),
      node.y + radius * 0.025,
      Math.max(7, radius * 0.055),
      tint,
      labelOnRight ? "left" : "right",
    );
  }

  function drawThermopile(layout, time) {
    const hot = layout.thermalNodes.hot;
    const cold = layout.thermalNodes.cold;
    const control1 = { x: layout.cx - layout.radius * 0.25, y: layout.cy - layout.radius * 0.54 };
    const control2 = { x: layout.cx + layout.radius * 0.25, y: layout.cy - layout.radius * 0.54 };

    context.beginPath();
    context.moveTo(hot.x, hot.y);
    context.bezierCurveTo(control1.x, control1.y, control2.x, control2.y, cold.x, cold.y);
    context.strokeStyle = "#15100d";
    context.lineWidth = Math.max(4, layout.radius * 0.045);
    context.lineCap = "round";
    context.stroke();
    context.strokeStyle = thermopile.connected ? "#b7773f" : "#6b5947";
    context.lineWidth = Math.max(2, layout.radius * 0.019);
    context.stroke();
    context.strokeStyle = "rgba(255,220,157,.72)";
    context.lineWidth = Math.max(1, layout.radius * 0.006);
    context.stroke();

    for (let pulse = 0; pulse < 4; pulse += 1) {
      const progress = (time * 0.00018 + pulse * 0.25) % 1;
      const inverse = 1 - progress;
      const x =
        inverse ** 3 * hot.x +
        3 * inverse ** 2 * progress * control1.x +
        3 * inverse * progress ** 2 * control2.x +
        progress ** 3 * cold.x;
      const y =
        inverse ** 3 * hot.y +
        3 * inverse ** 2 * progress * control1.y +
        3 * inverse * progress ** 2 * control2.y +
        progress ** 3 * cold.y;
      context.fillStyle = thermopile.connected ? "#ffe4a3" : "#81715f";
      context.beginPath();
      context.arc(x, y, Math.max(1.5, layout.radius * 0.018), 0, Math.PI * 2);
      context.fill();
    }

    drawThermalNode(hot, "HOT", thermopile.hotCelsius, "#fa8750", layout.radius);
    drawThermalNode(cold, "COLD", thermopile.coldCelsius, "#79c7d0", layout.radius);
    if (layout.thermalNodes.extraHot && layout.thermalNodes.extraCold) {
      drawThermalNode(
        layout.thermalNodes.extraHot,
        "HOT II",
        thermopile.hotCelsius + 6,
        "#fa8750",
        layout.radius * 0.85,
      );
      drawThermalNode(
        layout.thermalNodes.extraCold,
        "COLD II",
        thermopile.coldCelsius - 2,
        "#79c7d0",
        layout.radius * 0.85,
      );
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

  function drawEnergyStorageHud(width, height, compact) {
    const x = 28;
    const y = compact ? 48 : 56;
    const barWidth = compact ? 132 : 168;
    const barHeight = compact ? 8 : 10;
    const ratio =
      energyStorage.capacityMillijoules > 0
        ? Math.min(1, energyStorage.storedMillijoules / energyStorage.capacityMillijoules)
        : 0;
    const fontSize = compact ? 8 : 10;
    const lineGap = compact ? 12 : 14;

    const maxDoorTarget = auxiliaryDoors.reduce(
      (max, door) => Math.max(max, door.requiredMillijoules),
      1,
    );
    const harvestProgress = Math.min(
      100,
      Math.round((energyStorage.totalHarvestedMillijoules / maxDoorTarget) * 100),
    );
    const openDoors = auxiliaryDoors.filter((door) => door.activated).length;
    const playerStatus =
      player.hazardCooldown > 0
        ? "RECOVERING"
        : player.grounded
          ? "GROUNDED"
          : "AIRBORNE";
    const gVec = getGravityVector();
    const gravityText =
      currentLevel.number === 2
        ? `GRAVITY ${gVec.label} (${gravityState.actionCount % gravityState.actionsPerRotation}/${gravityState.actionsPerRotation})`
        : `GRAVITY ${gVec.label}`;

    drawText(
      `LEVEL ${currentLevel.number}  /  ${playerStatus}  /  HP ${player.integrity}/${player.maxIntegrity}`,
      x,
      y,
      fontSize,
      player.hazardCooldown > 0 ? "#ff9b54" : "#f4c86a",
    );

    drawText(
      `THERMAL  ${energyStorage.storedMillijoules.toFixed(1)} / ${energyStorage.capacityMillijoules} mJ`,
      x,
      y + lineGap,
      fontSize,
      colors.parchment,
    );

    const barY = y + lineGap + 5;
    context.fillStyle = "rgba(16, 13, 11, 0.85)";
    context.fillRect(x, barY, barWidth, barHeight);
    context.strokeStyle = "rgba(224, 183, 107, 0.55)";
    context.lineWidth = 1;
    context.strokeRect(x, barY, barWidth, barHeight);

    if (ratio > 0) {
      const fillGrad = context.createLinearGradient(x, barY, x + barWidth, barY);
      fillGrad.addColorStop(0, "#c87d2e");
      fillGrad.addColorStop(1, "#f4c86a");
      context.fillStyle = fillGrad;
      context.fillRect(x + 1, barY + 1, Math.max(0, (barWidth - 2) * ratio), barHeight - 2);
    }

    drawText(
      `POWER ${energyStorage.availablePowerMilliwatts.toFixed(1)} mW  (PEAK ${energyStorage.peakPowerMilliwatts.toFixed(1)})`,
      x,
      barY + barHeight + lineGap,
      compact ? 7 : 9,
      energyStorage.availablePowerMilliwatts > 0 ? "#e4bd70" : colors.muted,
    );
    drawText(
      `HARVEST ${energyStorage.totalHarvestedMillijoules.toFixed(1)} mJ (${harvestProgress}%  /  DOORS ${openDoors}/${auxiliaryDoors.length})`,
      x,
      barY + barHeight + lineGap * 2,
      compact ? 7 : 8,
      colors.muted,
    );
    drawText(
      gravityText,
      x,
      barY + barHeight + lineGap * 3,
      compact ? 7 : 8,
      currentLevel.number === 2 ? "#f4c86a" : colors.muted,
    );
  }

  function drawGameOverScreen(width, height, compact) {
    if (!currentLevel.failed) return;

    context.save();
    context.fillStyle = "rgba(18, 8, 6, 0.78)";
    context.fillRect(0, 0, width, height);

    const boxWidth = Math.min(width - 48, compact ? 290 : 380);
    const boxHeight = compact ? 168 : 194;
    const bx = (width - boxWidth) / 2;
    const by = (height - boxHeight) / 2;

    context.fillStyle = "#221210";
    context.fillRect(bx, by, boxWidth, boxHeight);
    context.strokeStyle = "#e06c50";
    context.lineWidth = 2;
    context.strokeRect(bx, by, boxWidth, boxHeight);
    context.strokeStyle = "rgba(224, 108, 80, 0.35)";
    context.lineWidth = 1;
    context.strokeRect(bx + 6, by + 6, boxWidth - 12, boxHeight - 12);

    const cx = width / 2;
    drawText(
      "GAME OVER",
      cx,
      by + (compact ? 38 : 44),
      compact ? 16 : 20,
      "#ff8a6b",
      "center",
    );
    drawText(
      currentLevel.failureReason || "THERMAL HARVESTING FAILED",
      cx,
      by + (compact ? 60 : 68),
      compact ? 8 : 10,
      colors.parchment,
      "center",
    );
    drawText(
      `HARVESTED: ${energyStorage.totalHarvestedMillijoules.toFixed(1)} mJ`,
      cx,
      by + (compact ? 94 : 106),
      compact ? 10 : 12,
      colors.parchment,
      "center",
    );
    drawText(
      `DOORS OPEN: ${auxiliaryDoors.filter((d) => d.activated).length}/${auxiliaryDoors.length}`,
      cx,
      by + (compact ? 114 : 128),
      compact ? 10 : 12,
      colors.muted,
      "center",
    );
    drawText(
      "PRESS R TO RETRY LEVEL",
      cx,
      by + (compact ? 144 : 164),
      compact ? 8 : 10,
      "#f4c86a",
      "center",
    );
    context.restore();
  }

  function drawVictoryScreen(width, height, compact) {
    if (!currentLevel.completed) return;

    context.save();
    context.fillStyle = "rgba(12, 9, 7, 0.72)";
    context.fillRect(0, 0, width, height);

    const boxWidth = Math.min(width - 48, compact ? 290 : 380);
    const boxHeight = compact ? 176 : 204;
    const bx = (width - boxWidth) / 2;
    const by = (height - boxHeight) / 2;

    context.fillStyle = "#1e1611";
    context.fillRect(bx, by, boxWidth, boxHeight);
    context.strokeStyle = "#f0ca7a";
    context.lineWidth = 2;
    context.strokeRect(bx, by, boxWidth, boxHeight);
    context.strokeStyle = "rgba(224, 183, 107, 0.35)";
    context.lineWidth = 1;
    context.strokeRect(bx + 6, by + 6, boxWidth - 12, boxHeight - 12);

    const cx = width / 2;
    drawText(
      `LEVEL ${currentLevel.number} COMPLETE`,
      cx,
      by + (compact ? 38 : 44),
      compact ? 16 : 20,
      "#f4c86a",
      "center",
    );
    drawText(
      "ALL AUXILIARY DOORS ACTIVATED",
      cx,
      by + (compact ? 60 : 68),
      compact ? 9 : 11,
      colors.parchment,
      "center",
    );
    drawText(
      `HARVESTED: ${energyStorage.totalHarvestedMillijoules.toFixed(1)} mJ`,
      cx,
      by + (compact ? 92 : 104),
      compact ? 10 : 12,
      colors.parchment,
      "center",
    );
    drawText(
      `STORED: ${energyStorage.storedMillijoules.toFixed(1)} / ${energyStorage.capacityMillijoules} mJ`,
      cx,
      by + (compact ? 112 : 126),
      compact ? 10 : 12,
      colors.parchment,
      "center",
    );
    drawText(
      `PEAK POWER: ${energyStorage.peakPowerMilliwatts.toFixed(1)} mW`,
      cx,
      by + (compact ? 132 : 148),
      compact ? 10 : 12,
      "#e4bd70",
      "center",
    );
    drawText(
      currentLevel.number === 1
        ? "PRESS ENTER FOR LEVEL 2"
        : "THERMOPILE POCKETWATCH STABILIZED",
      cx,
      by + (compact ? 158 : 178),
      compact ? 8 : 9,
      currentLevel.number === 1 ? "#f4c86a" : colors.muted,
      "center",
    );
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
    const layout = getLayout(width, height);
    const { cx, cy, radius, platforms } = layout;

    context.strokeStyle = "rgb(224 183 107 / 30%)";
    context.lineWidth = 1;
    context.strokeRect(14, 14, width - 28, height - 28);
    drawText("THE THERMOPILE", 28, compact ? 32 : 38, compact ? 13 : 16, colors.parchment);
    drawText(
      currentLevel.subtitle,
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

    drawText(
      `ΔT  +${thermopile.gradientCelsius.toFixed(1)}°C`,
      cx,
      cy - radius * 0.62,
      Math.max(8, radius * 0.065),
      colors.brassLight,
      "center",
    );
    drawText("THERMOPILE  /  No. 07", cx, cy - radius * 0.54, radius * 0.034, colors.muted, "center");

    const upperGear = { x: cx + radius * 0.43, y: cy - radius * 0.36, r: radius * 0.19 };
    const mainGear = { x: cx - radius * 0.31, y: cy - radius * 0.03, r: radius * 0.3 };
    const lowerGear = { x: cx + radius * 0.4, y: cy + radius * 0.31, r: radius * 0.2 };
    const escapeGear = { x: cx + radius * 0.08, y: cy - radius * 0.27, r: radius * 0.115 };

    drawGear(upperGear.x, upperGear.y, upperGear.r, 16, -time * 0.00018, true);
    drawGear(mainGear.x, mainGear.y, mainGear.r, 24, time * 0.00011);
    drawGear(lowerGear.x, lowerGear.y, lowerGear.r, 18, -time * 0.00015, true);
    drawGear(escapeGear.x, escapeGear.y, escapeGear.r, 12, time * 0.00024);

    for (const platform of platforms) {
      drawPlatform(platform.x, platform.y, platform.width, radius);
    }

    context.strokeStyle = "#b68149";
    context.lineWidth = Math.max(1, radius * 0.025);
    context.beginPath();
    context.moveTo(cx - radius * 0.38, cy + radius * 0.12);
    context.lineTo(cx - radius * 0.38, cy + radius * 0.51);
    context.moveTo(cx + radius * 0.43, cy + radius * 0.12);
    context.lineTo(cx + radius * 0.43, cy + radius * 0.51);
    context.stroke();

    drawThermopile(layout, time);
    drawEscapement(
      escapeGear.x - radius * 0.12,
      escapeGear.y - radius * 0.08,
      radius * 0.58,
      Math.sin(time * 0.003) * 0.18,
    );
    drawAuxiliaryDoors(layout, time);
    drawSlippingCoils(layout, time);
    drawEmbers(layout, time);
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
    drawText(
      `${energyStorage.availablePowerMilliwatts.toFixed(1)} mW  /  ${energyStorage.totalHarvestedMillijoules.toFixed(1)} mJ HARVESTED`,
      cx,
      cy + radius * 0.78,
      Math.max(7, radius * 0.05),
      energyStorage.availablePowerMilliwatts > 0 ? "#e4bd70" : colors.muted,
      "center",
    );
    drawEnergyStorageHud(width, height, compact);
    drawPlayer();
    drawEmberPrompt(layout);
    drawText(
      "A/D MOVE  /  SPACE JUMP  /  E COLLECT  /  CLICK EMBER  /  DRAG",
      cx,
      height - 18,
      compact ? 7 : 9,
      colors.muted,
      "center",
    );
    drawVictoryScreen(width, height, compact);
    drawGameOverScreen(width, height, compact);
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
    if (!currentLevel.completed && !currentLevel.failed) {
      updatePlayer(dt, layout);
      updateThermopile(dt, time);
      coolEmbers(dt);
      updateAuxiliaryDoors(dt);
      updateSlippingCoils(dt, layout, time);
    }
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

  function pointerPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
  }

  function snapDraggedPlayerToPlatform(layout) {
    const bounds = getPlayerBounds();
    const platform = layout.platforms.find(
      (candidate) =>
        Math.abs(player.y - candidate.y) <= player.size * 0.3 &&
        overlapsPlatformHorizontally(bounds, candidate),
    );
    if (platform) {
      player.y = platform.y;
      player.vy = 0;
      player.grounded = true;
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const bounds = canvas.getBoundingClientRect();
    const layout = getLayout(bounds.width, bounds.height);
    syncPlayerLayout(layout);
    const point = pointerPosition(event);
    const spriteBounds = getPlayerBounds();
    canvas.focus();

    const clickedEmber = findEmberAtPoint(point, layout);
    if (clickedEmber) {
      if (isPlayerNearEmber(player, clickedEmber, layout)) {
        collectEmber(clickedEmber);
        return;
      }
      const position = getEmberPosition(clickedEmber, layout);
      player.targetEmberId = clickedEmber.id;
      player.targetPlatform = layout.platforms[clickedEmber.platformIndex];
      player.targetX = position.x;
      return;
    }

    if (
      point.x >= spriteBounds.left &&
      point.x <= spriteBounds.right &&
      point.y >= spriteBounds.top &&
      point.y <= spriteBounds.bottom
    ) {
      player.dragging = true;
      player.dragPointerId = event.pointerId;
      player.dragOffsetX = player.x - point.x;
      player.dragOffsetY = player.y - point.y;
      player.initialized = false;
    player.vx = 0;
      player.vy = 0;
      player.grounded = false;
      player.targetX = null;
      player.targetPlatform = null;
      player.targetEmberId = null;
      player.jumpQueued = false;
      canvas.setPointerCapture(event.pointerId);
      return;
    }

    const platform = platformAtPoint(point, layout);
    const margin = player.size * 0.6;
    player.targetEmberId = null;
    player.targetPlatform = platform;
    player.targetX = Math.max(
      platform.x + margin,
      Math.min(platform.x + platform.width - margin, point.x),
    );
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!player.dragging || event.pointerId !== player.dragPointerId) return;
    const bounds = canvas.getBoundingClientRect();
    const layout = getLayout(bounds.width, bounds.height);
    syncPlayerLayout(layout);
    const point = pointerPosition(event);
    player.x = point.x + player.dragOffsetX;
    player.y = point.y + player.dragOffsetY;
    player.initialized = false;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.hazardCooldown = 0;
    player.integrity = player.maxIntegrity;
    clampPlayerToWatch(layout);
    snapDraggedPlayerToPlatform(layout);
  });

  function endPlayerDrag(event) {
    if (!player.dragging || event.pointerId !== player.dragPointerId) return;
    player.dragging = false;
    player.dragPointerId = null;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }

  canvas.addEventListener("pointerup", endPlayerDrag);
  canvas.addEventListener("pointercancel", endPlayerDrag);
  canvas.addEventListener("lostpointercapture", endPlayerDrag);

  function collectNearbyEmber() {
    const bounds = canvas.getBoundingClientRect();
    const layout = getLayout(bounds.width, bounds.height);
    syncPlayerLayout(layout);
    const ember = findNearbyEmber(layout);
    if (ember) collectEmber(ember);
  }

  function startLevel(levelNumber) {
    currentLevel.number = levelNumber;
    currentLevel.completed = false;
    currentLevel.failed = false;
    currentLevel.failureReason = "";
    currentLevel.name = levelNumber === 2 ? "ADVANCED CHRONOMETER" : "POCKETWATCH INTERIOR";
    currentLevel.subtitle =
      levelNumber === 2 ? "LEVEL 2  /  CALIBRE XXIV" : "LEVEL 1  /  CALIBRE XVIII";

    energyStorage.storedMillijoules = 0;
    energyStorage.totalHarvestedMillijoules = 0;
    energyStorage.thermopileHarvestedMillijoules = 0;
    energyStorage.emberHarvestedMillijoules = 0;
    energyStorage.overflowMillijoules = 0;
    energyStorage.peakPowerMilliwatts = 0;

    gravityState.directionIndex = 0;
    gravityState.actionCount = 0;

    for (const door of auxiliaryDoors) {
      door.activated = false;
      door.openAmount = 0;
      const baseRequired = door.id === "aux-west" ? 40 : 90;
      door.requiredMillijoules = levelNumber === 2 ? baseRequired + 35 : baseRequired;
    }

    for (const coil of slippingCoils) {
      coil.phase = coil.id === "coil-upper" ? 0 : Math.PI;
      coil.slipping = false;
    }

    if (levelNumber === 1) {
      embers.splice(
        0,
        embers.length,
        {
          id: "mainspring",
          label: "SPRING",
          platformIndex: 1,
          platformOffset: 0.23,
          initialCelsius: 146,
          temperatureCelsius: 146,
          coolingRate: 1.8,
        },
        {
          id: "escapement",
          label: "ESCAPE",
          platformIndex: 0,
          platformOffset: 0.77,
          initialCelsius: 132,
          temperatureCelsius: 132,
          coolingRate: 2.1,
        },
      );
    } else if (levelNumber === 2) {
      embers.splice(
        0,
        embers.length,
        {
          id: "balance-ember",
          label: "BALANCE",
          platformIndex: 2,
          platformOffset: 0.22,
          initialCelsius: 162,
          temperatureCelsius: 162,
          coolingRate: 1.5,
        },
        {
          id: "escapement-ember",
          label: "ESCAPE",
          platformIndex: 2,
          platformOffset: 0.82,
          initialCelsius: 154,
          temperatureCelsius: 154,
          coolingRate: 1.7,
        },
        {
          id: "mainspring-ember",
          label: "SPRING",
          platformIndex: 0,
          platformOffset: 0.78,
          initialCelsius: 148,
          temperatureCelsius: 148,
          coolingRate: 1.8,
        },
        {
          id: "crown-ember",
          label: "CROWN",
          platformIndex: 1,
          platformOffset: 0.52,
          initialCelsius: 158,
          temperatureCelsius: 158,
          coolingRate: 1.6,
        },
      );
    }

    player.initialized = false;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.hazardCooldown = 0;
    player.integrity = player.maxIntegrity;
    player.targetX = null;
    player.targetPlatform = null;
    player.targetEmberId = null;
  }

  window.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && currentLevel.completed && currentLevel.number === 1) {
      startLevel(2);
      return;
    }
    if (event.key === "r" || event.key === "R") {
      startLevel(currentLevel.number);
      return;
    }
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "a", "d", "arrowup", "w", " ", "e"].includes(key)) {
      event.preventDefault();
    }
    if (["arrowleft", "arrowright", "a", "d"].includes(key)) {
      keysDown.add(key);
      player.targetX = null;
      player.targetPlatform = null;
      player.targetEmberId = null;
    }
    if (["arrowup", "w", " "].includes(key) && !event.repeat) {
      player.jumpQueued = true;
      player.targetPlatform = null;
      player.targetX = null;
      player.targetEmberId = null;
    }
    if (key === "e" && !event.repeat) {
      collectNearbyEmber();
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
