/**
 * Zero-GC 3D Capsule / Spine-Segment Collision & Separation Math
 * Keeps swimming fish naturally steering around each other and prevents body clipping.
 */

export interface SegmentSeparationResult {
  /** Unscaled world-space separation vector from B's closest spine point to A's closest spine point */
  dx: number;
  dy: number;
  dz: number;
  /** Anisotropically scaled distance between the two spine segments */
  distScaled: number;
  /** Closest parameter on segment A in [0, 1] */
  s: number;
  /** Closest parameter on segment B in [0, 1] */
  t: number;
}

const EPS = 1e-6;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Exact closest-points distance between two 3D line segments (A0->A1 and B0->B1)
 * with optional vertical anisotropy scale `yScale` (e.g. >1 for flatter top-down Koi).
 * Writes directly into `out` with zero heap allocations.
 */
export function computeSegmentSeparation(
  ax0: number,
  ay0: number,
  az0: number,
  ax1: number,
  ay1: number,
  az1: number,
  bx0: number,
  by0: number,
  bz0: number,
  bx1: number,
  by1: number,
  bz1: number,
  yScale: number,
  out: SegmentSeparationResult
): void {
  const say0 = ay0 * yScale;
  const say1 = ay1 * yScale;
  const sby0 = by0 * yScale;
  const sby1 = by1 * yScale;

  const d1x = ax1 - ax0;
  const d1y = say1 - say0;
  const d1z = az1 - az0;

  const d2x = bx1 - bx0;
  const d2y = sby1 - sby0;
  const d2z = bz1 - bz0;

  const rx = ax0 - bx0;
  const ry = say0 - sby0;
  const rz = az0 - bz0;

  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;

  let s = 0;
  let t = 0;

  if (a <= EPS && e <= EPS) {
    s = 0;
    t = 0;
  } else if (a <= EPS) {
    s = 0;
    t = clamp01(f / e);
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0;
      s = clamp01(-c / a);
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom > EPS ? clamp01((b * f - c * e) / denom) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp01(-c / a);
      } else if (t > 1) {
        t = 1;
        s = clamp01((b - c) / a);
      }
    }
  }

  const cax = ax0 + d1x * s;
  const cay = say0 + d1y * s;
  const caz = az0 + d1z * s;

  const cbx = bx0 + d2x * t;
  const cby = sby0 + d2y * t;
  const cbz = bz0 + d2z * t;

  const sdx = cax - cbx;
  const sdy = cay - cby;
  const sdz = caz - cbz;

  out.dx = sdx;
  out.dy = yScale !== 0 ? sdy / yScale : sdy;
  out.dz = sdz;
  out.distScaled = Math.sqrt(sdx * sdx + sdy * sdy + sdz * sdz);
  out.s = s;
  out.t = t;
}
