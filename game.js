(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  const context = canvas.getContext("2d");
  const colors = {
    ink: "#17211c",
    panel: "#202c25",
    brass: "#c5a66a",
    brassLight: "#ead6a1",
    parchment: "#e8dfc7",
    muted: "#9b9b81",
    heat: "#e77f48",
    teal: "#7fb4a0",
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

  function drawGear(x, y, radius, teeth, rotation = 0) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.strokeStyle = colors.brass;
    context.lineWidth = Math.max(2, radius * 0.09);
    context.beginPath();
    for (let tooth = 0; tooth < teeth * 2; tooth += 1) {
      const angle = (tooth * Math.PI) / teeth;
      const outerRadius = tooth % 2 === 0 ? radius : radius * 0.82;
      const px = Math.cos(angle) * outerRadius;
      const py = Math.sin(angle) * outerRadius;
      if (tooth === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.stroke();
    context.beginPath();
    context.arc(0, 0, radius * 0.43, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(0, 0, radius * 0.1, 0, Math.PI * 2);
    context.fillStyle = colors.brassLight;
    context.fill();
    context.restore();
  }

  function drawDial(x, y, radius, value, label) {
    context.save();
    context.translate(x, y);
    context.strokeStyle = colors.brass;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius, Math.PI * 0.78, Math.PI * 2.22);
    context.stroke();

    for (let mark = 0; mark <= 10; mark += 1) {
      const angle = Math.PI * 0.78 + (mark / 10) * Math.PI * 1.44;
      const inner = radius * 0.78;
      context.beginPath();
      context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      context.stroke();
    }

    const needleAngle = Math.PI * 0.78 + value * Math.PI * 1.44;
    context.strokeStyle = colors.heat;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(
      Math.cos(needleAngle) * radius * 0.72,
      Math.sin(needleAngle) * radius * 0.72,
    );
    context.stroke();
    context.fillStyle = colors.brassLight;
    context.beginPath();
    context.arc(0, 0, 4, 0, Math.PI * 2);
    context.fill();
    drawText(label, 0, radius + 24, 12, colors.muted, "center");
    context.restore();
  }

  function drawScene(width, height) {
    context.clearRect(0, 0, width, height);
    context.fillStyle = colors.ink;
    context.fillRect(0, 0, width, height);

    const gradient = context.createRadialGradient(
      width * 0.5,
      height * 0.46,
      20,
      width * 0.5,
      height * 0.46,
      Math.max(width, height) * 0.72,
    );
    gradient.addColorStop(0, "#2d3b30");
    gradient.addColorStop(1, colors.ink);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    const compact = width < 600 || height < 460;
    const unit = Math.min(width, height);
    const cx = width / 2;
    const cy = height * (compact ? 0.53 : 0.54);
    const radius = Math.min(unit * (compact ? 0.2 : 0.23), 150);
    const panelWidth = Math.min(width - 36, 840);
    const panelX = (width - panelWidth) / 2;

    context.strokeStyle = "rgb(197 166 106 / 18%)";
    context.lineWidth = 1;
    context.strokeRect(18, 18, width - 36, height - 36);

    drawText("HOROLOGY", panelX + 8, 58, compact ? 12 : 14, colors.brass);
    drawText("THERMOPILE", panelX + 8, 84, compact ? 22 : 30, colors.parchment);
    drawText(
      "FIELD INSTRUMENT  /  No. 07",
      panelX + panelWidth - 8,
      59,
      compact ? 9 : 11,
      colors.muted,
      "right",
    );

    const benchY = height * 0.82;
    context.fillStyle = "#342d22";
    context.fillRect(0, benchY, width, height - benchY);
    context.fillStyle = "#574631";
    context.fillRect(0, benchY, width, 5);

    const heatX = cx - radius * 2.15;
    const heatY = cy + radius * 0.08;
    const glow = context.createRadialGradient(
      heatX,
      heatY,
      3,
      heatX,
      heatY,
      radius * 0.9,
    );
    glow.addColorStop(0, "rgb(255 183 94 / 55%)");
    glow.addColorStop(1, "rgb(231 127 72 / 0%)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(heatX, heatY, radius * 0.9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.heat;
    context.beginPath();
    context.arc(heatX, heatY, radius * 0.13, 0, Math.PI * 2);
    context.fill();
    drawText("HEAT", heatX, heatY + radius * 0.45, 10, colors.muted, "center");

    context.strokeStyle = "rgb(231 127 72 / 35%)";
    context.setLineDash([5, 9]);
    context.beginPath();
    context.moveTo(heatX + radius * 0.28, heatY);
    context.lineTo(cx - radius * 0.95, heatY);
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = colors.panel;
    context.strokeStyle = colors.brass;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(
      cx - radius * 1.28,
      cy - radius * 1.22,
      radius * 2.56,
      radius * 2.16,
      12,
    );
    context.fill();
    context.stroke();

    drawGear(cx, cy, radius * 0.81, 24, -0.08);
    context.fillStyle = "#26352e";
    context.beginPath();
    context.arc(cx, cy, radius * 0.61, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = colors.brassLight;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, radius * 0.61, 0, Math.PI * 2);
    context.stroke();
    drawText("THERMOPILE", cx, cy - 8, compact ? 10 : 12, colors.parchment, "center");
    drawText("ΔT  +18.4°", cx, cy + 14, compact ? 11 : 14, colors.teal, "center");

    drawDial(cx - radius * 1.7, cy + radius * 0.18, radius * 0.35, 0.67, "TEMP");
    drawDial(cx + radius * 1.7, cy + radius * 0.18, radius * 0.35, 0.42, "OUTPUT");
    drawGear(panelX + 40, benchY - 28, 22, 12, 0.2);
    drawGear(panelX + panelWidth - 40, benchY - 28, 18, 10, -0.15);

    if (!compact) {
      drawText(
        "A CLOCKWORK STUDY IN HEAT AND TIME",
        cx,
        height - 38,
        10,
        colors.muted,
        "center",
      );
    }
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    drawScene(bounds.width, bounds.height);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
})();
