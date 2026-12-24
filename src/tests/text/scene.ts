import { grayToLuminance } from '../seeing/config';
import { BACKGROUND, SCENE } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  게임 장면 바탕 — 여러 색 얼룩 (글자 보기 테스트의 진하기·표시 방식 부분)
 * ─────────────────────────────────────────────────────────────────────────────
 *  위는 하늘색, 아래는 풀·흙색으로 깔고, 그 위에 하늘·물·풀·숲·흙·불빛·마법 색 얼룩을 얹는다.
 *  색이 화려해도 **밝기 분포는 회색 장면과 같게** 둔다 — 얼룩마다 "회색 62 ± 26 과 같은 밝기"의
 *  색을 고른다. 그래야 진하기 결과(평균 회색 62 기준 대비)를 어두운·밝은 바탕과 나란히 비교할 수 있다.
 *  얼룩 위치·색은 고정 씨앗값이라 모든 참여자에게 같다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

type Rgb = readonly [number, number, number];

/** 고정 씨앗값 난수 */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** OKLCH → 선형 sRGB (화면 밖 값일 수 있다) */
function oklchToLinear(L: number, C: number, hueDeg: number): Rgb {
  const h = (hueDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const luminanceOf = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const inGamut = (rgb: Rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
const encode = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
};

/**
 * 상대 휘도가 회색 gray 와 같은, 색상각 hue 의 색 (sRGB 0~255).
 * 그 밝기에서 화면이 낼 수 없는 채도면 채도를 낮춘다.
 */
export function colorWithGrayLuminance(gray: number, hue: number, chroma: number): Rgb {
  const target = grayToLuminance(gray);
  for (let c = chroma; c > 0; c -= 0.005) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 32; i += 1) {
      const mid = (lo + hi) / 2;
      if (luminanceOf(oklchToLinear(mid, c, hue)) < target) lo = mid;
      else hi = mid;
    }
    const lin = oklchToLinear((lo + hi) / 2, c, hue);
    if (inGamut(lin)) return [encode(lin[0]), encode(lin[1]), encode(lin[2])];
  }
  return [gray, gray, gray];
}

interface Blob {
  /** 0~1 (영역 비율) */
  x: number;
  y: number;
  /** CSS px */
  r: number;
  rgb: Rgb;
}

let cachedBlobs: Blob[] | null = null;
let cachedBase: { sky: Rgb; ground: Rgb } | null = null;

function blobs(): Blob[] {
  if (cachedBlobs) return cachedBlobs;
  const rand = seeded(SCENE.seed);
  const base = BACKGROUND.scene;
  const list: Blob[] = [];
  for (let i = 0; i < SCENE.blobs; i += 1) {
    const x = rand();
    const y = rand();
    const r = 60 + rand() * 120;
    const hue = SCENE.hues[Math.floor(rand() * SCENE.hues.length)];
    // 회색 장면과 같은 밝기 규칙: 밝은 얼룩·어두운 얼룩을 번갈아
    const gray = i % 2 === 0 ? base + SCENE.amplitude : base - SCENE.amplitude;
    list.push({ x, y, r, rgb: colorWithGrayLuminance(gray, hue, SCENE.chroma) });
  }
  cachedBlobs = list;
  return list;
}

function baseColors(): { sky: Rgb; ground: Rgb } {
  if (cachedBase) return cachedBase;
  const base = BACKGROUND.scene;
  cachedBase = {
    sky: colorWithGrayLuminance(base, SCENE.skyHue, SCENE.chroma),
    ground: colorWithGrayLuminance(base, SCENE.groundHue, SCENE.chroma),
  };
  return cachedBase;
}

const rgbText = ([r, g, b]: Rgb, alpha = 1) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

/** 장면을 (0,0)~(w,h) 에 칠한다. scale = 화면 배율 (얼룩 크기를 CSS px 기준으로 맞춘다) */
export function paintScene(ctx: CanvasRenderingContext2D, w: number, h: number, scale: number): void {
  const { sky, ground } = baseColors();
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, rgbText(sky));
  bg.addColorStop(1, rgbText(ground));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  for (const blob of blobs()) {
    const x = blob.x * w;
    const y = blob.y * h;
    const r = blob.r * scale;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgbText(blob.rgb));
    g.addColorStop(SCENE.solidCore, rgbText(blob.rgb));
    g.addColorStop(1, rgbText(blob.rgb, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
