/* solve.js — 창에서 무엇이 보이는지 지도로 셈하고, 모든 구간과 견준다. 화면 그림과 같은 높이·같은 거리·같은 가림을 쓴다.
   보임은 셋으로 나눈다: 1 누구에게나 보임(좁은 창에서도), 0 아무에게도 안 보임(넓은 창에서도), 2 창 크기에 따라 다름. 가르는 데에는 0과 1만 쓴다. */
import { MAT, SIZE } from "./world.js"; import { RANGE } from "./view.js"; import { SKY, sunAt, moonAt } from "./light.js";
export const GAP = 50, NARROW = Math.tan((26 * Math.PI) / 180), WIDE = Math.tan((39.5 * Math.PI) / 180);
/** 단서. 밤에는 불빛과 굴만 남는다 */
export const CLUES = ["sea", "lake", "snow", "pine", "maple", "field", "light", "mill", "chim", "tower", "oak", "tun", "br"], MARK = ["light", "mill", "chim", "tower", "oak"], NIGHT = ["light", "mill", "chim", "tower", "tun"], C = Object.fromEntries(CLUES.map((k, i) => [k, i])), NC = CLUES.length;
const U = []; for (let i = -10; i <= 10; i++) U.push((i / 10) * WIDE);
/** 한 자리에서 한쪽 창으로 보이는 것 → 단서마다 0·1·2 */
export function look(w, E, wx = "clear", out = new Uint8Array(NC), list = null) {
  out.fill(0); if (E.tun) { out[C.tun] = 1; return out; } out[C.br] = E.br ? 1 : 0;
  const Fx = Math.cos(E.yaw), Fy = Math.sin(E.yaw), vis = Math.min(21000, SKY[wx].far * 1.32), n = new Float32Array(NC), m = new Float32Array(NC), ang = new Float32Array(12); let nn = 0;
  for (const u of U) { let top = -9; ang.fill(0); for (let z = 45; z < vis; z *= 1.045) { const x = E.x + z * (Fx - u * Fy), y = E.y + z * (Fy + u * Fx), h = w.hAt(x, y), s = (h - E.z) / z; if (s > top) { const k = w.mAt(x, y); if (top > -8) ang[k] += s - top; else ang[k] += s + 0.3; top = s; } if ((w.top - E.z) / z < top) break; }
    const nar = Math.abs(u) <= NARROW; if (nar) nn++; for (const [k, a, t] of [["sea", ang[1], 0.008], ["lake", ang[2], 0.01], ["snow", ang[6], 0.014], ["pine", ang[7], 0.05], ["maple", ang[8], 0.05], ["field", ang[9], 0.03]]) if (a > t * 0.35) { m[C[k]]++; if (a > t && nar) n[C[k]]++; } }
  for (const k of ["sea", "lake", "snow", "pine", "maple", "field"]) { const need = k === "pine" || k === "maple" || k === "field" ? 0.45 : k === "snow" ? 0.1 : 0.25; out[C[k]] = n[C[k]] / nn >= need ? 1 : m[C[k]] ? 2 : 0; }
  for (const q of w.marks) { const dx = q.x - E.x, dy = q.y - E.y, d = dx * Fx + dy * Fy; if (d < 60 || d > RANGE[q.t] || d > vis) continue; const u = (-dx * Fy + dy * Fx) / d; if (Math.abs(u) > WIDE * 1.03) continue; const hg = SIZE[q.t], s1 = (q.o.z + hg * 0.5 - E.z) / d, s2 = (q.o.z + hg * 0.97 - E.z) / d; let top = -9; for (let z = 45; z < d - 40; z *= 1.04) { const s = (w.hAt(E.x + z * (Fx - u * Fy), E.y + z * (Fy + u * Fx)) - E.z) / z; if (s > top) top = s; } const sz = hg / d, i = C[q.t]; if (top > s2 || sz < 0.007) continue; const ok = top < s1 && sz > 0.0155 && Math.abs(u) < NARROW * 0.97; if (ok) out[i] = 1; else if (!out[i]) out[i] = 2; if (list && ok) list.push({ i: q.i, t: q.t, u, d }); }
  return out;
}
/** 온 철길을 50m마다 훑은 표: 구간마다 앞으로 갈 때의 오른쪽(0)과 왼쪽(1) */
export function survey(w, wx = "clear") { const T = w.secs.map((s) => { const n = Math.floor(s.len / GAP) + 1, a = [new Uint8Array(n * NC), new Uint8Array(n * NC)]; for (let k = 0; k < n; k++) { const p = w.pos(s.i, 1, k * GAP); for (const e of [0, 1]) look(w, w.eye(p, e ? -1 : 1), wx, a[e].subarray(k * NC, k * NC + NC)); } return { n, a }; }); return { wx, T }; }
/** 구간 sec을 dir로 달릴 때 d미터 자리, side쪽 창의 단서 */
export const cell = (V, w, sec, dir, d, side) => { const q = V.T[sec], D = dir > 0 ? d : w.secs[sec].len - d, k = Math.max(0, Math.min(q.n - 1, Math.round(D / GAP))), e = side * dir > 0 ? 0 : 1; return q.a[e].subarray(k * NC, k * NC + NC); };
/** 해(밤에는 달)가 창에 드는가 */
export function sunBit(hour, yaw) { let o = sunAt(hour); if (o.alt < -0.02) o = moonAt(hour); if (o.alt < 0.01) return 2; let a = o.yaw - yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return a > 0.9 ? 0 : a < 0.42 && o.alt < 0.24 ? 1 : 2; }
/** 본 것: clip = {sec, dir, a, b}, sides = 볼 수 있는 쪽. 50m마다의 단서 줄 */
export function watch(V, w, clip, sides, o = {}) { const rows = [], keys = o.night ? NIGHT : CLUES; for (let d = clip.a; d <= clip.b + 1; d += GAP) { const r = []; for (const s of sides) { const c = cell(V, w, clip.sec, clip.dir, d, s); for (const k of keys) r.push(c[C[k]]); if (o.hour != null && o.sun !== false) { const p = w.pos(clip.sec, clip.dir, d); r.push(p.tun ? 2 : sunBit(o.hour, w.eye(p, s).yaw)); } } rows.push(r); } return rows; }
/** 두 줄이 확실히 어긋난 칸의 수(50m 단위) */
export function clash(A, B) { let n = 0; for (let i = 0; i < A.length; i++) { const a = A[i], b = B[i]; if (!b) { n++; continue; } for (let k = 0; k < a.length; k++) if (a[k] + b[k] === 1) { n++; break; } } return n; }
/** 본 것과 가장 덜 어긋나는 자리들. 모든 구간, 두 방향, 50m마다 맞춰 본다 */
export function rivals(V, w, clip, sides, o = {}) { const A = watch(V, w, clip, sides, o), L = clip.b - clip.a, R = []; for (const s of w.secs) for (const dir of [1, -1]) { let best = 1e9, at = 0; for (let a = 0; a + L <= s.len + 1; a += GAP) { const n = clash(A, watch(V, w, { sec: s.i, dir, a, b: a + L }, sides, o)); if (n < best) { best = n; at = a; } } if (best < 1e9) R.push({ sec: s.i, dir, n: best, a: at }); } return R.sort((a, b) => a.n - b.n); }
/** 단서 하나로 짧게 본 것: 창마다 보였나(1), 전혀 안 보였나(0), 애매한가(2) + 굴과 다리의 수 */
export function sum(V, w, clip, sides, o = {}) { const keys = (o.night ? NIGHT : CLUES).filter((k) => k !== "tun" && k !== "br"), r = { side: {} }; for (const s of sides) { const q = (r.side[s] = {}); for (const k of keys) { let y = 0, m = 0, n = 0; for (let d = clip.a; d <= clip.b + 1; d += GAP) { const v = cell(V, w, clip.sec, clip.dir, d, s)[C[k]]; n++; if (v === 1) y++; else if (v === 2) m++; } const far = k === "pine" || k === "maple" || k === "field" ? 7 : 3; q[k] = y >= far ? 1 : y + m === 0 ? 0 : 2; } if (o.hour != null && o.sun !== false) { let y = 0, z = 0, n = 0; for (let d = clip.a; d <= clip.b + 1; d += GAP) { const p = w.pos(clip.sec, clip.dir, d); if (p.tun) continue; const v = sunBit(o.hour, w.eye(p, s).yaw); n++; if (v === 1) y++; else if (v === 0) z++; } q.sun = y > n * 0.3 ? 1 : z > n * 0.97 ? 0 : 2; } }
  const S = w.secs[clip.sec], inn = ([a, b]) => { const A = clip.dir > 0 ? a : S.len - b, B = clip.dir > 0 ? b : S.len - a; return Math.min(B, clip.b) - Math.max(A, clip.a) > 60; }; r.tun = S.tun.filter(inn).length; r.br = S.br.filter(([a, b]) => { const m = (a + b) / 2, d = clip.dir > 0 ? m : S.len - m; return d > clip.a && d < clip.b; }).length; return r; }
/** 고른 구간과 본 것이 다른 점: [{k, side, saw}] — saw가 참이면 창밖에는 있었는데 고른 구간에는 없고, 거짓이면 그 반대 */
export function differ(V, w, clip, pick, sides, o = {}) { const A = sum(V, w, clip, sides, o), B = sum(V, w, { sec: pick.sec, dir: pick.dir, a: 0, b: w.secs[pick.sec].len }, sides, o), out = []; for (const s of sides) for (const k of Object.keys(A.side[s])) { const a = A.side[s][k], b = B.side[s][k]; if (a === 1 && b === 0) out.push({ k, side: s, saw: true }); } if (A.tun > B.tun) out.push({ k: "tun", saw: true }); if (!o.night && A.br > B.br) out.push({ k: "br", saw: true });
  // 고른 구간의 어디에 맞춰 봐도 늘 보였어야 하는 것
  const L = clip.b - clip.a, len = w.secs[pick.sec].len; for (const s of sides) for (const k of Object.keys(A.side[s])) if (A.side[s][k] === 0) { let all = true; for (let a = 0; a + L <= len + 1 && all; a += 200) if (sum(V, w, { ...pick, a, b: a + L }, [s], o).side[s][k] !== 1) all = false; if (all) out.push({ k, side: s, saw: false }); } const T = (c) => sum(V, w, c, sides, o); { let t = true, b = true; for (let a = 0; a + L <= len + 1; a += 200) { const q = T({ ...pick, a, b: a + L }); if (!q.tun) t = false; if (!q.br) b = false; } if (t && !A.tun) out.push({ k: "tun", saw: false }); if (b && !A.br && !o.night) out.push({ k: "br", saw: false }); } return out; }
/** 사진 한 장의 생김새: 단서 줄과 표지들의 자리 */
export function still(w, E, wx) { const list = [], v = look(w, E, wx, new Uint8Array(NC), list); return { v, list: list.sort((a, b) => a.u - b.u) }; }
/** 두 사진이 헷갈릴 만큼 같은가 */
export function alike(A, B) { for (let k = 0; k < NC; k++) if (A.v[k] + B.v[k] === 1 && A.v[k] !== 2 && B.v[k] !== 2) return false; const a = A.list, b = B.list; if (a.length !== b.length) return Math.abs(a.length - b.length) < 2 && !a.length + !b.length === 1 ? false : a.length && b.length ? a.every((q) => b.some((r) => r.t === q.t && Math.abs(r.u - q.u) < 0.16 && near(q.d, r.d))) : true; return a.every((q, i) => b[i].t === q.t && Math.abs(b[i].u - q.u) < 0.16 && near(q.d, b[i].d)); }
const near = (a, b) => Math.max(a, b) / Math.min(a, b) < 1.4;
/** 온 철길에서 그 사진과 헷갈리는 자리(지도의 점) */
export function twins(w, E, wx, track) { const A = still(w, E, wx), R = []; for (const q of track) if (alike(A, q.s)) R.push(q); return R; }
export const allStills = (w, wx, step = 100) => { const R = []; for (const s of w.secs) for (let D = 0; D <= s.len; D += step) for (const side of [1, -1]) { const p = w.pos(s.i, 1, D), E = w.eye(p, side); if (!p.tun) R.push({ sec: s.i, D, side, x: E.x, y: E.y, s: still(w, E, wx) }); } return R; };
