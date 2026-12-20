import { getRaritySymbol, TYPE_COLORS } from '../data/sets';
import { EnergyType, PackSet, PokemonCard } from '../data/types';
import { getOfficialArtworkUrl } from '../data/pokemonDb';

const CARD_W = 512;
const CARD_H = 716;

// Global artwork image cache with CORS enabled for safe WebGL texture uploads
const artworkCache = new Map<string, HTMLImageElement | 'loading' | 'error'>();
const artworkListeners = new Map<string, Set<() => void>>();

export function loadArtworkImage(url: string, onLoad: () => void): HTMLImageElement | null {
  const existing = artworkCache.get(url);
  if (existing && existing !== 'loading' && existing !== 'error') {
    return existing;
  }
  if (existing === 'error') return null;

  let listeners = artworkListeners.get(url);
  if (!listeners) {
    listeners = new Set();
    artworkListeners.set(url, listeners);
  }
  listeners.add(onLoad);

  if (existing === 'loading') return null;

  artworkCache.set(url, 'loading');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    artworkCache.set(url, img);
    const cbs = artworkListeners.get(url);
    artworkListeners.delete(url);
    if (cbs) cbs.forEach((cb) => cb());
  };
  img.onerror = () => {
    artworkCache.set(url, 'error');
    artworkListeners.delete(url);
  };
  img.src = url;
  return null;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawEnergyIcon(
  ctx: CanvasRenderingContext2D,
  type: EnergyType,
  cx: number,
  cy: number,
  r: number
) {
  const palette = TYPE_COLORS[type];
  ctx.save();
  // Outer ring & gradient sphere
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, palette.primary);
  grad.addColorStop(1, palette.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.stroke();

  // Inner symbol
  ctx.fillStyle = type === 'Lightning' || type === 'Colorless' ? '#1e293b' : '#ffffff';
  ctx.strokeStyle = type === 'Lightning' || type === 'Colorless' ? '#1e293b' : '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (type) {
    case 'Fire': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.58);
      ctx.bezierCurveTo(cx + r * 0.52, cy - r * 0.08, cx + r * 0.52, cy + r * 0.55, cx, cy + r * 0.58);
      ctx.bezierCurveTo(cx - r * 0.52, cy + r * 0.55, cx - r * 0.52, cy - r * 0.08, cx, cy - r * 0.58);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.22, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Water': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.56);
      ctx.quadraticCurveTo(cx + r * 0.52, cy + r * 0.1, cx, cy + r * 0.56);
      ctx.quadraticCurveTo(cx - r * 0.52, cy + r * 0.1, cx, cy - r * 0.56);
      ctx.fill();
      break;
    }
    case 'Grass': {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.28, r * 0.52, Math.PI / 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.dark;
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.25, cy + r * 0.34);
      ctx.lineTo(cx + r * 0.22, cy - r * 0.32);
      ctx.stroke();
      break;
    }
    case 'Lightning': {
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.16, cy - r * 0.62);
      ctx.lineTo(cx - r * 0.34, cy + r * 0.08);
      ctx.lineTo(cx + r * 0.06, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.18, cy + r * 0.62);
      ctx.lineTo(cx + r * 0.36, cy - r * 0.08);
      ctx.lineTo(cx - r * 0.04, cy - r * 0.08);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'Psychic': {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.55, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.dark;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Fighting': {
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.34, cy - r * 0.3, r * 0.68, r * 0.6, r * 0.18);
      ctx.fill();
      break;
    }
    case 'Darkness': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.44, 0.35, Math.PI * 2 - 0.35);
      ctx.quadraticCurveTo(cx - r * 0.08, cy, cx + Math.cos(0.35) * r * 0.44, cy + Math.sin(0.35) * r * 0.44);
      ctx.fill();
      break;
    }
    case 'Metal': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 2;
        const px = cx + Math.cos(ang) * r * 0.48;
        const py = cy + Math.sin(ang) * r * 0.48;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'Dragon': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.54);
      ctx.lineTo(cx + r * 0.42, cy + r * 0.05);
      ctx.lineTo(cx, cy + r * 0.54);
      ctx.lineTo(cx - r * 0.42, cy + r * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      // 6-point colorless star
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.52 : r * 0.22;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFallbackCrest(
  ctx: CanvasRenderingContext2D,
  card: PokemonCard,
  ax: number,
  ay: number,
  aw: number,
  ah: number
) {
  const cx = ax + aw / 2;
  const cy = ay + ah / 2 - 4;
  ctx.save();
  // Subtle geometric Pokéball emblem
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 74, cy);
  ctx.lineTo(cx + 74, cy);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  drawEnergyIcon(ctx, card.type, cx, cy, 34);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 22px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`#${String(card.dexId).padStart(3, '0')} ${card.name.toUpperCase()}`, cx, ay + ah - 22);
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
  }
}

export function renderCardFrontToCanvas(
  canvas: HTMLCanvasElement,
  card: PokemonCard,
  onAsyncArtwork?: () => void
) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = TYPE_COLORS[card.type];
  const isRainbow = card.borderStyle === 'rainbow';
  const isPrismatic = card.borderStyle === 'prismatic';
  const isGalaxy = card.borderStyle === 'galaxy';
  const isGold = card.borderStyle === 'gold';
  const isFullArt = card.borderStyle === 'fullart' || isPrismatic || isGalaxy;
  const isSpecialSecret = isGold || isRainbow || isPrismatic || isGalaxy;

  ctx.clearRect(0, 0, CARD_W, CARD_H);

  // Outer card rounded rectangle
  roundRectPath(ctx, 0, 0, CARD_W, CARD_H, 26);
  if (isGalaxy) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#312e81');
    g.addColorStop(0.3, '#c084fc');
    g.addColorStop(0.65, '#38bdf8');
    g.addColorStop(1, '#fde047');
    ctx.fillStyle = g;
  } else if (isPrismatic) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#67e8f9');
    g.addColorStop(0.28, '#f472b6');
    g.addColorStop(0.55, '#fde047');
    g.addColorStop(0.8, '#a78bfa');
    g.addColorStop(1, '#34d399');
    ctx.fillStyle = g;
  } else if (isRainbow) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#f472b6');
    g.addColorStop(0.25, '#fbbf24');
    g.addColorStop(0.5, '#34d399');
    g.addColorStop(0.75, '#38bdf8');
    g.addColorStop(1, '#c084fc');
    ctx.fillStyle = g;
  } else if (isGold) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.35, '#d97706');
    g.addColorStop(0.65, '#fef08a');
    g.addColorStop(1, '#92400e');
    ctx.fillStyle = g;
  } else if (isFullArt) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#e2e8f0');
    g.addColorStop(0.5, palette.primary);
    g.addColorStop(1, '#94a3b8');
    ctx.fillStyle = g;
  } else if (card.borderStyle === 'yellow') {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#facc15');
    g.addColorStop(0.5, '#eab308');
    g.addColorStop(1, '#d97706');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#e2e8f0');
    g.addColorStop(0.5, '#cbd5e1');
    g.addColorStop(1, '#94a3b8');
    ctx.fillStyle = g;
  }
  ctx.fill();

  // Inner body background
  const pad = 19;
  roundRectPath(ctx, pad, pad, CARD_W - pad * 2, CARD_H - pad * 2, 16);
  const bodyGrad = ctx.createLinearGradient(0, pad, CARD_W, CARD_H - pad);
  if (isGalaxy) {
    bodyGrad.addColorStop(0, '#09071a');
    bodyGrad.addColorStop(0.42, '#2e1065');
    bodyGrad.addColorStop(0.75, '#0c4a6e');
    bodyGrad.addColorStop(1, '#050814');
  } else if (isPrismatic) {
    bodyGrad.addColorStop(0, '#1e1b4b');
    bodyGrad.addColorStop(0.35, '#831843');
    bodyGrad.addColorStop(0.68, '#0e7490');
    bodyGrad.addColorStop(1, '#0f172a');
  } else if (isRainbow) {
    bodyGrad.addColorStop(0, '#fce7f3');
    bodyGrad.addColorStop(0.3, '#fef3c7');
    bodyGrad.addColorStop(0.6, '#d1fae5');
    bodyGrad.addColorStop(0.82, '#e0f2fe');
    bodyGrad.addColorStop(1, '#f3e8ff');
  } else if (isGold) {
    bodyGrad.addColorStop(0, '#fef9c3');
    bodyGrad.addColorStop(0.45, '#fde68a');
    bodyGrad.addColorStop(1, '#b45309');
  } else if (isFullArt) {
    bodyGrad.addColorStop(0, palette.dark);
    bodyGrad.addColorStop(0.42, palette.primary);
    bodyGrad.addColorStop(1, '#0f172a');
  } else {
    bodyGrad.addColorStop(0, palette.light);
    bodyGrad.addColorStop(0.55, palette.primary);
    bodyGrad.addColorStop(1, palette.dark);
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Tactile decorative grain / crystal facets / starfield
  ctx.save();
  roundRectPath(ctx, pad, pad, CARD_W - pad * 2, CARD_H - pad * 2, 16);
  ctx.clip();
  if (isPrismatic) {
    // Diamond crystal geometric shards
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const cx = (i * 97) % CARD_W;
      const cy = (i * 131) % CARD_H;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 68);
      ctx.lineTo(cx + 52, cy);
      ctx.lineTo(cx, cy + 68);
      ctx.lineTo(cx - 52, cy);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (isGalaxy) {
    // Deep nebula starfield
    for (let i = 0; i < 72; i++) {
      const sx = (i * 89 + card.dexId * 17) % CARD_W;
      const sy = (i * 61 + card.dexId * 29) % CARD_H;
      const sr = (i % 4 === 0) ? 3.2 : 1.4;
      ctx.fillStyle = i % 5 === 0 ? '#fde047' : i % 3 === 0 ? '#c4b5fd' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = -CARD_H; i < CARD_W + CARD_H; i += 24) {
      ctx.fillRect(i, 0, 2, CARD_H);
    }
  }
  ctx.restore();

  // Full art / secret rare radiant aura
  const artX = 36;
  const artY = 98;
  const artW = CARD_W - 72;
  const artH = 290;

  if (isFullArt || isSpecialSecret) {
    ctx.save();
    roundRectPath(ctx, pad, pad, CARD_W - pad * 2, CARD_H - pad * 2, 16);
    ctx.clip();
    const rad = ctx.createRadialGradient(CARD_W / 2, 260, 24, CARD_W / 2, 260, 360);
    rad.addColorStop(
      0,
      isGold
        ? 'rgba(255,255,230,0.88)'
        : isGalaxy
        ? 'rgba(167,139,250,0.65)'
        : isPrismatic
        ? 'rgba(224,242,254,0.75)'
        : 'rgba(255,255,255,0.52)'
    );
    rad.addColorStop(0.55, isGold ? 'rgba(234,179,8,0.28)' : 'rgba(255,255,255,0.08)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    ctx.strokeStyle = isGold ? 'rgba(255,250,180,0.38)' : 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(CARD_W / 2 + Math.cos(a) * 65, 250 + Math.sin(a) * 65);
      ctx.lineTo(CARD_W / 2 + Math.cos(a) * 420, 250 + Math.sin(a) * 420);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stage badge top-left
  roundRectPath(ctx, 26, 30, 86, 26, 13);
  ctx.fillStyle = isGold
    ? '#713f12'
    : isGalaxy
    ? '#312e81'
    : isPrismatic
    ? '#0e7490'
    : isRainbow
    ? '#9d174d'
    : '#e2e8f0';
  ctx.fill();
  ctx.strokeStyle = isSpecialSecret ? '#fef08a' : '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = isSpecialSecret ? '#fef9c3' : '#0f172a';
  ctx.font = '800 13px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.stage.toUpperCase(), 69, 43);

  // Header name + HP + energy icon
  const headerDark = isFullArt;
  ctx.fillStyle = headerDark ? '#ffffff' : '#0f172a';
  ctx.textAlign = 'left';
  ctx.font = '800 28px "Outfit", sans-serif';
  const nameX = 120;
  const maxNameW = 240;
  let dispName = card.name;
  while (ctx.measureText(dispName).width > maxNameW && dispName.length > 6) {
    dispName = dispName.slice(0, -1);
  }
  if (headerDark) {
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 6;
  }
  ctx.fillText(dispName, nameX, 46);

  if (card.evolvesFrom && (card.stage === 'Stage 1' || card.stage === 'Stage 2')) {
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = headerDark ? 'rgba(255,255,255,0.85)' : '#1e293b';
    ctx.fillText(`Evolves from ${card.evolvesFrom}`, nameX, 74);
  }

  // HP
  ctx.textAlign = 'right';
  ctx.fillStyle = headerDark ? '#fef08a' : '#0f172a';
  ctx.font = '800 32px "Outfit", sans-serif';
  const hpText = `${card.hp}`;
  const hpW = ctx.measureText(hpText).width;
  ctx.fillText(hpText, CARD_W - 70, 46);
  ctx.font = '700 13px "Outfit", sans-serif';
  ctx.fillText('HP', CARD_W - 70 - hpW - 4, 51);
  ctx.shadowBlur = 0;

  drawEnergyIcon(ctx, card.type, CARD_W - 44, 46, 20);

  // Artwork Window (framed on normal/holo, floating cleanly on fullart/gold)
  if (!isFullArt && !isGold) {
    // Silver/Gold inner bevel frame
    roundRectPath(ctx, artX - 5, artY - 5, artW + 10, artH + 10, 10);
    const frameGrad = ctx.createLinearGradient(artX, artY, artX + artW, artY + artH);
    frameGrad.addColorStop(0, '#f8fafc');
    frameGrad.addColorStop(0.5, '#94a3b8');
    frameGrad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = frameGrad;
    ctx.fill();
  }

  ctx.save();
  roundRectPath(ctx, artX, artY, artW, artH, 8);
  ctx.clip();

  // Rich elemental scene backdrop inside art box
  const sceneGrad = ctx.createLinearGradient(artX, artY, artX + artW, artY + artH);
  if (isGalaxy) {
    sceneGrad.addColorStop(0, '#020617');
    sceneGrad.addColorStop(0.42, '#4c1d95');
    sceneGrad.addColorStop(0.75, '#0369a1');
    sceneGrad.addColorStop(1, '#f59e0b');
  } else if (isPrismatic) {
    sceneGrad.addColorStop(0, '#0891b2');
    sceneGrad.addColorStop(0.35, '#db2777');
    sceneGrad.addColorStop(0.7, '#7c3aed');
    sceneGrad.addColorStop(1, '#facc15');
  } else if (isRainbow) {
    sceneGrad.addColorStop(0, '#f472b6');
    sceneGrad.addColorStop(0.3, '#fbbf24');
    sceneGrad.addColorStop(0.6, '#34d399');
    sceneGrad.addColorStop(1, '#60a5fa');
  } else if (isGold) {
    sceneGrad.addColorStop(0, '#78350f');
    sceneGrad.addColorStop(0.5, '#d97706');
    sceneGrad.addColorStop(1, '#fef08a');
  } else {
    sceneGrad.addColorStop(0, palette.dark);
    sceneGrad.addColorStop(0.5, palette.primary);
    sceneGrad.addColorStop(1, '#0f172a');
  }
  ctx.fillStyle = sceneGrad;
  ctx.fillRect(artX, artY, artW, artH);

  // Soft horizon glow & bokeh circles
  const glow = ctx.createRadialGradient(artX + artW * 0.5, artY + artH * 0.48, 20, artX + artW * 0.5, artY + artH * 0.48, 200);
  glow.addColorStop(0, 'rgba(255,255,255,0.48)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(artX, artY, artW, artH);

  for (let i = 0; i < 8; i++) {
    const bx = artX + ((card.dexId * 37 + i * 71) % artW);
    const by = artY + ((card.dexId * 23 + i * 53) % artH);
    const br = 12 + ((card.dexId + i * 19) % 28);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Try real official artwork (composited seamlessly when loaded!)
  const img = loadArtworkImage(card.artworkUrl, () => {
    if (onAsyncArtwork) onAsyncArtwork();
  });
  if (img) {
    const size = Math.min(artW * 0.9, artH * 0.96);
    const ix = artX + (artW - size) / 2;
    const iy = artY + (artH - size) / 2 + 4;
    // Soft grounded shadow under artwork
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(artX + artW / 2, artY + artH - 18, size * 0.34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(img, ix, iy, size, size);
  } else {
    drawFallbackCrest(ctx, card, artX, artY, artW, artH);
  }
  ctx.restore();

  // Authentic Spec Bar beneath artwork
  const specY = artY + artH + 10;
  roundRectPath(ctx, 40, specY, CARD_W - 80, 24, 6);
  ctx.fillStyle = isFullArt ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.82)';
  ctx.fill();
  ctx.fillStyle = isFullArt ? '#e2e8f0' : '#1e293b';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `NO. ${String(card.dexId).padStart(4, '0')}  ${card.category} Pokémon  HT: ${card.height}  WT: ${card.weight}`,
    CARD_W / 2,
    specY + 13
  );

  // Move / Ability container panel
  const panelTop = specY + 34;
  const panelBottom = CARD_H - 96;
  const panelH = panelBottom - panelTop;

  roundRectPath(ctx, 32, panelTop, CARD_W - 64, panelH, 12);
  ctx.fillStyle = isFullArt
    ? 'rgba(11,16,25,0.76)'
    : isGold
    ? 'rgba(254,249,195,0.82)'
    : 'rgba(255,255,255,0.74)';
  ctx.fill();

  const textMain = isFullArt ? '#f8fafc' : '#0f172a';
  const textSub = isFullArt ? '#cbd5e1' : '#334155';

  let cursorY = panelTop + 18;

  // Ability block
  if (card.ability) {
    roundRectPath(ctx, 44, cursorY - 6, 74, 22, 11);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Ability', 81, cursorY + 5);

    ctx.textAlign = 'left';
    ctx.fillStyle = isFullArt ? '#fca5a5' : '#b91c1c';
    ctx.font = '800 17px "Outfit", sans-serif';
    ctx.fillText(card.ability.name, 128, cursorY + 6);

    ctx.fillStyle = textSub;
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    drawWrappedText(ctx, card.ability.effect, 46, cursorY + 26, CARD_W - 92, 15, 2);
    cursorY += 58;
  }

  // Attacks
  card.attacks.forEach((atk) => {
    // Energy cost pips
    const startX = 56;
    atk.cost.forEach((costType, idx) => {
      drawEnergyIcon(ctx, costType, startX + idx * 28, cursorY + 12, 12);
    });
    const atkNameX = startX + atk.cost.length * 28 + 14;
    ctx.textAlign = 'left';
    ctx.fillStyle = textMain;
    ctx.font = '800 21px "Outfit", sans-serif';
    ctx.fillText(atk.name, atkNameX, cursorY + 13);

    ctx.textAlign = 'right';
    ctx.font = '800 26px "Outfit", sans-serif';
    ctx.fillText(`${atk.damage}${atk.damageSuffix ?? ''}`, CARD_W - 46, cursorY + 14);

    if (atk.effect) {
      ctx.textAlign = 'left';
      ctx.fillStyle = textSub;
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      drawWrappedText(ctx, atk.effect, 46, cursorY + 34, CARD_W - 96, 15, 2);
      cursorY += 66;
    } else {
      cursorY += 46;
    }
  });

  // Weakness / Resistance / Retreat strip
  const wrY = CARD_H - 84;
  roundRectPath(ctx, 32, wrY, CARD_W - 64, 34, 8);
  ctx.fillStyle = isFullArt ? 'rgba(15,23,42,0.88)' : 'rgba(241,245,249,0.92)';
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = isFullArt ? '#cbd5e1' : '#334155';
  ctx.font = '700 11px "Outfit", sans-serif';
  ctx.fillText('WEAKNESS', 44, wrY + 17);
  drawEnergyIcon(ctx, card.weakness, 122, wrY + 17, 10);
  ctx.fillStyle = isFullArt ? '#ffffff' : '#0f172a';
  ctx.font = '800 14px "Outfit", sans-serif';
  ctx.fillText('×2', 138, wrY + 18);

  ctx.fillStyle = isFullArt ? '#cbd5e1' : '#334155';
  ctx.font = '700 11px "Outfit", sans-serif';
  ctx.fillText('RESISTANCE', 194, wrY + 17);
  if (card.resistance) {
    drawEnergyIcon(ctx, card.resistance, 286, wrY + 17, 10);
    ctx.fillStyle = isFullArt ? '#ffffff' : '#0f172a';
    ctx.font = '800 13px "Outfit", sans-serif';
    ctx.fillText('-30', 302, wrY + 18);
  } else {
    ctx.fillStyle = isFullArt ? '#94a3b8' : '#64748b';
    ctx.fillText('—', 284, wrY + 18);
  }

  ctx.fillStyle = isFullArt ? '#cbd5e1' : '#334155';
  ctx.font = '700 11px "Outfit", sans-serif';
  ctx.fillText('RETREAT', 356, wrY + 17);
  for (let i = 0; i < Math.min(3, card.retreat); i++) {
    drawEnergyIcon(ctx, 'Colorless', 426 + i * 20, wrY + 17, 8);
  }

  // Footer strip: Regulation mark, Set Code, Collector Number, Rarity Symbol, Illustrator
  const footY = CARD_H - 36;
  roundRectPath(ctx, 32, footY - 10, 22, 20, 4);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(card.regulationMark, 43, footY + 1);

  ctx.textAlign = 'left';
  ctx.fillStyle = isFullArt ? '#f1f5f9' : '#0f172a';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText(`${card.setCode} · ${card.collectorNumber}  ${getRaritySymbol(card.rarity)}`, 62, footY + 1);

  ctx.textAlign = 'right';
  ctx.fillStyle = isFullArt ? '#cbd5e1' : '#1e293b';
  ctx.font = 'italic 600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Illus. ${card.illustrator}`, CARD_W - 34, footY + 1);
}

export function renderCardBackToCanvas(canvas: HTMLCanvasElement) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Classic deep navy blue Pokémon card back
  roundRectPath(ctx, 0, 0, CARD_W, CARD_H, 26);
  ctx.fillStyle = '#1e3a8a';
  ctx.fill();

  roundRectPath(ctx, 18, 18, CARD_W - 36, CARD_H - 36, 18);
  const bg = ctx.createRadialGradient(CARD_W / 2, CARD_H / 2, 24, CARD_W / 2, CARD_H / 2, 360);
  bg.addColorStop(0, '#38bdf8');
  bg.addColorStop(0.35, '#1d4ed8');
  bg.addColorStop(0.72, '#1e3a8a');
  bg.addColorStop(1, '#0b1936');
  ctx.fillStyle = bg;
  ctx.fill();

  // Concentric swirl rings
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
  for (let i = 0; i < 6; i++) {
    ctx.lineWidth = 5 - i * 0.5;
    ctx.beginPath();
    ctx.arc(CARD_W / 2, CARD_H / 2, 95 + i * 38, i * 0.4, Math.PI * 1.45 + i * 0.4);
    ctx.stroke();
  }
  ctx.restore();

  // Center iconic embossed Pokéball
  const cx = CARD_W / 2;
  const cy = CARD_H / 2;
  const br = 96;

  // Soft outer gold aura
  ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, br + 22, 0, Math.PI * 2);
  ctx.fill();

  // Top red half
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, br, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Bottom white half
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, br, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  // Center black band
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cx - br, cy - 11, br * 2, 22);

  // Outer black ring
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, br, 0, Math.PI * 2);
  ctx.stroke();

  // Inner button
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();

  // Subtle top & bottom emblem text
  ctx.fillStyle = '#facc15';
  ctx.font = '800 44px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#0f172a';
  ctx.shadowBlur = 12;
  ctx.fillText('POKÉVAULT', cx, 118);

  ctx.save();
  ctx.translate(cx, CARD_H - 118);
  ctx.rotate(Math.PI);
  ctx.fillText('POKÉVAULT', 0, 0);
  ctx.restore();
  ctx.shadowBlur = 0;

  // Inner gold trim border
  roundRectPath(ctx, 24, 24, CARD_W - 48, CARD_H - 48, 14);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function renderPackFoilBumpMap(canvas: HTMLCanvasElement) {
  canvas.width = 512;
  canvas.height = 840;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Mid-gray neutral base
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 840);

  // Subtle brushed foil micro-grain across body
  for (let i = 0; i < 4200; i++) {
    const x = (i * 197 + (i % 13) * 31) % 512;
    const y = 74 + ((i * 89 + (i % 17) * 43) % 696);
    const v = 114 + ((i * 29) % 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2 + (i % 3), 1);
  }

  // Soft pillowed tension creases radiating from corners & side seams
  const creaseCoords: Array<[number, number, number, number, number]> = [
    [0, 140, 128, 220, 0.35],
    [512, 160, 385, 250, 0.32],
    [0, 380, 110, 415, 0.22],
    [512, 410, 396, 465, 0.24],
    [0, 620, 140, 585, 0.3],
    [512, 650, 368, 600, 0.3],
    [256, 74, 210, 145, 0.2],
    [256, 768, 310, 695, 0.22],
  ];
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2, alpha] of creaseCoords) {
    ctx.strokeStyle = `rgba(235,235,235,${alpha})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 14, x2, y2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(40,40,40,${alpha})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 8);
    ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 4, x2, y2 + 6);
    ctx.stroke();
  }

  // Subtle vertical foil reflection ribs along the pouch body
  for (let x = 24; x < 488; x += 28) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 74, 16, 696);
  }

  // Deep crisp embossed heat-seal crimp grooves at top & bottom!
  for (let x = 0; x < 512; x += 10) {
    const rib = ctx.createLinearGradient(x, 0, x + 10, 0);
    rib.addColorStop(0, '#181818');
    rib.addColorStop(0.45, '#f2f2f2');
    rib.addColorStop(0.65, '#c4c4c4');
    rib.addColorStop(1, '#1c1c1c');
    ctx.fillStyle = rib;
    ctx.fillRect(x, 0, 10, 74);
    ctx.fillRect(x, 766, 10, 74);
  }
  // Horizontal heat-seal score lines
  ctx.fillStyle = '#0e0e0e';
  ctx.fillRect(0, 71, 512, 4);
  ctx.fillRect(0, 764, 512, 4);
  ctx.fillStyle = '#ededed';
  ctx.fillRect(0, 75, 512, 2);
  ctx.fillRect(0, 761, 512, 2);

  // Embossed relief around set banner plate
  roundRectPath(ctx, 44, 628, 424, 92, 16);
  ctx.strokeStyle = '#f0f0f0';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Raised logo emboss band
  ctx.strokeStyle = '#e5e5e5';
  ctx.lineWidth = 10;
  ctx.font = '800 58px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('POKÉVAULT', 256, 146);

  // Pinched side seam border ridges
  ctx.fillStyle = '#202020';
  ctx.fillRect(0, 74, 14, 690);
  ctx.fillRect(498, 74, 14, 690);
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(14, 74, 5, 690);
  ctx.fillRect(493, 74, 5, 690);
}

export function renderPackFoilRoughnessMap(canvas: HTMLCanvasElement) {
  canvas.width = 512;
  canvas.height = 840;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Glossy metallic body (darker = shinier)
  ctx.fillStyle = '#303030';
  ctx.fillRect(0, 0, 512, 840);

  // Slightly rougher brushed metallic crimp seals so ribs sparkle differently
  ctx.fillStyle = '#6e6e6e';
  ctx.fillRect(0, 0, 512, 74);
  ctx.fillRect(0, 766, 512, 74);
  for (let x = 2; x < 512; x += 10) {
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(x, 0, 3, 74);
    ctx.fillRect(x, 766, 3, 74);
  }

  // Matte-ish ink over banner plate so text reads razor-sharp under studio lights
  roundRectPath(ctx, 44, 628, 424, 92, 16);
  ctx.fillStyle = '#8e8e8e';
  ctx.fill();

  // Diagonal holo foil sheen bands (ultra mirror-smooth)
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#0c0c0c';
  for (let i = -3; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 96, 74);
    ctx.lineTo(i * 96 + 34, 74);
    ctx.lineTo(i * 96 - 190, 766);
    ctx.lineTo(i * 96 - 224, 766);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderBoosterPackToCanvas(
  canvas: HTMLCanvasElement,
  set: PackSet,
  onAsyncArtwork?: () => void
) {
  canvas.width = 512;
  canvas.height = 840;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep multi-stop metallic foil gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 840);
  grad.addColorStop(0, set.packBgTop);
  grad.addColorStop(0.28, set.accentColor);
  grad.addColorStop(0.54, set.secondaryColor || set.packBgTop);
  grad.addColorStop(0.78, set.accentColor);
  grad.addColorStop(1, set.packBgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 840);

  // Fine horizontal brushed aluminum sheen lines
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 74; y < 766; y += 3) {
    if (y % 6 === 0) ctx.fillRect(0, y, 512, 1);
  }
  ctx.restore();

  // Diagonal prismatic foil shimmer rays
  ctx.save();
  ctx.globalAlpha = 0.24;
  for (let i = -3; i < 10; i++) {
    const rayG = ctx.createLinearGradient(i * 98, 0, i * 98 + 48, 0);
    rayG.addColorStop(0, 'rgba(255,255,255,0)');
    rayG.addColorStop(0.5, i % 2 === 0 ? '#ffffff' : '#fef08a');
    rayG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rayG;
    ctx.beginPath();
    ctx.moveTo(i * 98, 74);
    ctx.lineTo(i * 98 + 56, 74);
    ctx.lineTo(i * 98 - 190, 766);
    ctx.lineTo(i * 98 - 246, 766);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Geometric energy starburst behind mascot
  ctx.save();
  ctx.translate(256, 435);
  for (let i = 0; i < 20; i++) {
    ctx.rotate(Math.PI / 10);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-22, -320);
    ctx.lineTo(22, -320);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Foil side seam shadow & highlight creases
  const leftSeam = ctx.createLinearGradient(0, 0, 32, 0);
  leftSeam.addColorStop(0, 'rgba(2,6,23,0.75)');
  leftSeam.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  leftSeam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftSeam;
  ctx.fillRect(0, 74, 32, 692);

  const rightSeam = ctx.createLinearGradient(480, 0, 512, 0);
  rightSeam.addColorStop(0, 'rgba(0,0,0,0)');
  rightSeam.addColorStop(0.55, 'rgba(255,255,255,0.28)');
  rightSeam.addColorStop(1, 'rgba(2,6,23,0.75)');
  ctx.fillStyle = rightSeam;
  ctx.fillRect(480, 74, 32, 692);

  // Subtle metallic crinkle highlight streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, 175);
  ctx.quadraticCurveTo(68, 210, 128, 240);
  ctx.moveTo(494, 195);
  ctx.quadraticCurveTo(436, 232, 386, 270);
  ctx.moveTo(22, 610);
  ctx.quadraticCurveTo(80, 588, 134, 578);
  ctx.moveTo(490, 622);
  ctx.quadraticCurveTo(430, 596, 378, 590);
  ctx.stroke();
  ctx.restore();

  // Dark vignette frame for depth
  const vig = ctx.createRadialGradient(256, 440, 125, 256, 440, 440);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,6,23,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 74, 512, 692);

  // Top & bottom realistic ribbed heat-seal crimp bands
  const drawCrimpBand = (yStart: number, height: number, flip: boolean) => {
    const cg = ctx.createLinearGradient(0, yStart, 0, yStart + height);
    if (!flip) {
      cg.addColorStop(0, '#0f172a');
      cg.addColorStop(0.28, set.accentColor);
      cg.addColorStop(0.5, '#f8fafc');
      cg.addColorStop(0.75, '#475569');
      cg.addColorStop(1, '#0b1020');
    } else {
      cg.addColorStop(0, '#0b1020');
      cg.addColorStop(0.25, '#475569');
      cg.addColorStop(0.5, '#f8fafc');
      cg.addColorStop(0.74, set.accentColor);
      cg.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = cg;
    ctx.fillRect(0, yStart, 512, height);
    for (let x = 0; x < 512; x += 10) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(x, yStart, 3, height);
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fillRect(x + 4, yStart, 2, height);
    }
  };
  drawCrimpBand(0, 74, false);
  drawCrimpBand(766, 74, true);

  // Metallic inner frame border
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 86, 476, 668);

  // Featured Pokémon Artwork Hero inside booster pack
  const mainDex = set.featuredDexIds[0] ?? 6;
  const img = loadArtworkImage(getOfficialArtworkUrl(mainDex), () => {
    if (onAsyncArtwork) onAsyncArtwork();
  });

  // Radial energy halo behind mascot
  const halo = ctx.createRadialGradient(256, 442, 20, 256, 442, 218);
  halo.addColorStop(0, 'rgba(255,255,255,0.92)');
  halo.addColorStop(0.45, set.accentColor + 'aa');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 215, 512, 465);

  // Subtle foil diamond sparkles around artwork
  for (let i = 0; i < 18; i++) {
    const sx = 46 + ((i * 83 + mainDex * 19) % 420);
    const sy = 230 + ((i * 67 + mainDex * 11) % 390);
    const sr = 3 + (i % 4) * 2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 2);
    ctx.lineTo(sx + sr * 0.65, sy - sr * 0.65);
    ctx.lineTo(sx + sr * 2, sy);
    ctx.lineTo(sx + sr * 0.65, sy + sr * 0.65);
    ctx.lineTo(sx, sy + sr * 2);
    ctx.lineTo(sx - sr * 0.65, sy + sr * 0.65);
    ctx.lineTo(sx - sr * 2, sy);
    ctx.lineTo(sx - sr * 0.65, sy - sr * 0.65);
    ctx.closePath();
    ctx.fill();
  }

  if (img) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.58)';
    ctx.shadowBlur = 24;
    ctx.drawImage(img, 54, 238, 404, 404);
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 440, 126, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(130, 440);
    ctx.lineTo(382, 440);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(256, 440, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Embossed Pack Header Logo
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 13;
  ctx.font = '800 58px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 12;
  ctx.strokeText('POKÉVAULT', 256, 146);
  ctx.fillText('POKÉVAULT', 256, 146);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 19px "Outfit", sans-serif';
  ctx.shadowBlur = 8;
  ctx.fillText('TRADING CARD GAME · FOIL BOOSTER', 256, 194);
  ctx.shadowBlur = 0;

  // Metallic Set Name Banner Plate
  roundRectPath(ctx, 44, 628, 424, 92, 16);
  const plateGrad = ctx.createLinearGradient(0, 628, 0, 720);
  plateGrad.addColorStop(0, 'rgba(15, 23, 42, 0.94)');
  plateGrad.addColorStop(1, 'rgba(2, 6, 23, 0.96)');
  ctx.fillStyle = plateGrad;
  ctx.fill();
  ctx.strokeStyle = set.accentColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner brass hairline inside plate
  roundRectPath(ctx, 52, 636, 408, 76, 11);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 37px "Outfit", sans-serif';
  const sName = set.name.length > 18 ? set.name.slice(0, 18) : set.name;
  ctx.fillText(sName.toUpperCase(), 256, 666);

  ctx.fillStyle = set.accentColor;
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(`${set.code} · ${set.year} · ${set.totalCards} CARDS · ${set.era.toUpperCase()}`, 256, 699);

  // Bottom seal badge + mini barcode authenticity stamp
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 17px "Outfit", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('10 Additional Game Cards', 42, 745);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde047';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText('1ST EDITION FOIL', 470, 745);

  // Subtle dashed tear line near top crimp
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, 86);
  ctx.lineTo(496, 86);
  ctx.stroke();
  ctx.restore();
}

export function renderBoosterBoxToCanvas(
  canvas: HTMLCanvasElement,
  set: PackSet,
  side: 'front' | 'lid',
  onAsyncArtwork?: () => void
) {
  canvas.width = 640;
  canvas.height = side === 'front' ? 320 : 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const h = canvas.height;
  const grad = ctx.createLinearGradient(0, 0, 640, h);
  grad.addColorStop(0, set.packBgTop);
  grad.addColorStop(0.52, set.accentColor);
  grad.addColorStop(1, set.packBgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, h);

  // Fine cardboard linen weave texture
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, 640, 1);

  // Diagonal glossy shrink-wrap foil stripes
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#ffffff';
  for (let i = -2; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110, 0);
    ctx.lineTo(i * 110 + 38, 0);
    ctx.lineTo(i * 110 - 140, h);
    ctx.lineTo(i * 110 - 178, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Outer metallic bevel frame
  ctx.strokeStyle = set.accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 620, h - 20);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 600, h - 40);

  if (side === 'front') {
    const mainDex = set.featuredDexIds[0] ?? 6;
    const img = loadArtworkImage(getOfficialArtworkUrl(mainDex), () => {
      if (onAsyncArtwork) onAsyncArtwork();
    });

    roundRectPath(ctx, 28, 36, 410, 248, 16);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#facc15';
    ctx.font = '800 40px "Outfit", sans-serif';
    ctx.fillText('POKÉVAULT', 52, 92);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.fillText(set.name.toUpperCase().slice(0, 18), 52, 152);

    ctx.fillStyle = set.accentColor;
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(`BOOSTER DISPLAY BOX · 6 PACKS`, 52, 200);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Guaranteed Secret Hit · ${set.code} · ${set.year}`, 52, 242);

    if (img) {
      ctx.drawImage(img, 418, 22, 220, 270);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(528, 160, 74, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    roundRectPath(ctx, 36, 36, 568, 348, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = '800 58px "Outfit", sans-serif';
    ctx.fillText('POKÉVAULT', 320, 130);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px "Outfit", sans-serif';
    ctx.fillText(set.name.toUpperCase(), 320, 208);

    ctx.fillStyle = set.accentColor;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('6 BOOSTER PACKS · 60 CARDS', 320, 270);

    ctx.fillStyle = '#fde68a';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Includes 1 Guaranteed Rainbow / Gold / Prismatic / Galaxy', 320, 326);
  }
}
