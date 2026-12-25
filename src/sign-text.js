// Draw an entire line inside the painted border, including Thai glyph marks.
// Use explicit left alignment and our own scaling; avoid the Canvas
// fillText(maxWidth) alignment differences between browser engines.
export function drawSignText(ctx, text, width, height) {
  ctx.save();
  try {
    ctx.font = 'bold 63px "Noto Sans Thai", Tahoma, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.direction = "ltr";
    const m = ctx.measureText(text);
    const left = m.actualBoundingBoxLeft ?? 0;
    const right = m.actualBoundingBoxRight ?? m.width;
    const ascent = m.actualBoundingBoxAscent ?? 52;
    const descent = m.actualBoundingBoxDescent ?? 13;
    // Keep at least 18px between the lettering and the texture edges.
    const scale = Math.min(1, (width - 36) / Math.max(1, left + right), (height - 28) / Math.max(1, ascent + descent));
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.fillText(text, (left - right) / 2, (ascent - descent) / 2);
  } finally {
    ctx.restore();
  }
}
