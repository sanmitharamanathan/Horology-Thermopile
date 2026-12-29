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
    const cx = width / 2;
    const radius = Math.min(width * 0.41, height * 0.35, 238);
    const cy = Math.max(radius + 46, Math.min(height * 0.52, height - radius - 32));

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

    drawPlatform(cx - radius * 0.72, cy + radius * 0.12, radius * 1.12, radius);
    drawPlatform(cx - radius * 0.36, cy + radius * 0.51, radius * 1.05, radius);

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
    drawText("BRASS  /  STEEL  /  STEAM", cx, height - 18, compact ? 8 : 10, colors.muted, "center");
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    drawScene(bounds.width, bounds.height, performance.now());
  }

  function animate(time) {
    const bounds = canvas.getBoundingClientRect();
    drawScene(bounds.width, bounds.height, time);
    window.requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resizeCanvas);
  window.requestAnimationFrame(animate);
  resizeCanvas();
})();
