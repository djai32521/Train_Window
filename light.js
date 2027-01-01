/* light.js — 해와 달의 자리, 하루의 물감. 봄날(적위 0도), 북위 36도로 셈한다. 방향 벡터는 지도 좌표(x 동, y 남, z 위) */
export const LAT = 36, D2R = Math.PI / 180;
/** h시의 해: 방향 벡터, 고도(rad), 지도 방향각(동 0, 남 +90도) */
export function sunAt(h) { const H = (h - 12) * 15 * D2R, L = LAT * D2R, x = -Math.sin(H), y = Math.sin(L) * Math.cos(H), z = Math.cos(L) * Math.cos(H); return { x, y, z, alt: Math.asin(z), yaw: Math.atan2(y, x) }; }
/** 보름달로 두어 해의 맞은편에 있다 */
export const moonAt = (h) => sunAt(h - 12);
/** 해의 지도 방향각에서 시각을 되찾는다(6~18시) */
export function hourOf(yaw) { let best = 12, d = 9; for (let m = 360; m <= 1080; m += 2) { let e = sunAt(m / 60).yaw - yaw; e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); if (e < d) { d = e; best = m / 60; } } return best; }
const hx = (s) => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
// 시각: 하늘 위, 가운데, 지평선, 햇빛(곱), 그늘(곱), 구름 밝은 쪽, 구름 그늘, 물
const KEYS = [
  [0, "0b1230", "16214a", "2a3763", "3c4f86", "222c55", "3a4877", "1d2750", "15204a"], [4.4, "0e1638", "1e2c5c", "434d7c", "44558a", "27325e", "4a5585", "252f5c", "1b2856"],
  [5.3, "2c3c78", "7a6c9f", "f2a98b", "8a86ac", "555a8d", "e59c93", "6c6597", "6a6f9f"], [6.1, "5b7fb8", "d9a9ae", "ffcf96", "ffd2a0", "7c7ba8", "ffdcb5", "b68fa6", "a896a8"],
  [7.4, "6fa6cf", "b8d3d6", "fbe6c0", "fff0c8", "8795b8", "fffaf0", "b9c1cf", "7fb0bd"], [10.5, "4f97cc", "93c6dc", "e2f0e2", "fffbe6", "8ea6c4", "ffffff", "c4d3de", "4f9fb8"],
  [14, "4c93c8", "95c6da", "ecefd8", "fff8dc", "8ba2c2", "ffffff", "c3cfdb", "4d9ab4"], [16.2, "5b95c0", "b9cbc6", "fbe3b0", "ffe6ae", "8790b0", "fff3d6", "c0b9bd", "6a9fa9"],
  [17.4, "5a7fb0", "dbb198", "ffc079", "ffc078", "7d76a0", "ffd9a0", "b98a93", "a08f95"], [18.1, "46558f", "c0718a", "ff9560", "f79a72", "625c92", "ff9f7c", "84598a", "a06b82"],
  [18.9, "27336c", "6d5590", "d57f80", "7e74a4", "454a80", "a46f91", "4b467d", "5a4f80"], [20, "111a42", "202e60", "424c7c", "465a94", "293362", "424c7c", "222c5a", "1a2653"], [24, "0b1230", "16214a", "2a3763", "3c4f86", "222c55", "3a4877", "1d2750", "15204a"],
].map(([h, ...c]) => [h, ...c.map(hx)]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** 날씨마다 보이는 거리(m)와 구름의 양 */
export const SKY = { clear: { far: 15000, cover: 0.5, grey: 0 }, cloud: { far: 10000, cover: 0.34, grey: 0.35 }, rain: { far: 4200, cover: 0.2, grey: 0.7 }, mist: { far: 900, cover: 0.3, grey: 0.45 }, snow: { far: 3200, cover: 0.2, grey: 0.6 } };
export function envAt(hour, wx = "clear") {
  const h = ((hour % 24) + 24) % 24, w = SKY[wx]; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), q = a.slice(1).map((c, k) => mix(c, b[k + 1], t)), sun = sunAt(h), moon = moonAt(h), day = Math.max(0, Math.min(1, (sun.alt / D2R + 5) / 9)), night = Math.max(0, Math.min(1, (-sun.alt / D2R - 2) / 9));
  const g = (c, k = 1) => { const v = c[0] * 0.3 + c[1] * 0.56 + c[2] * 0.14; return mix(c, [v * 0.94, v * 0.98, v * 1.03], w.grey * k); }, [top, mid, hor, lit, shade, cl, cd, water] = q; const dim = wx === "clear" ? 1 : wx === "mist" ? 0.96 : 0.9;
  return { hour: h, wx, sun, moon, src: day > 0.02 ? sun : moon, day, night, far: w.far, cover: w.cover, top: g(top), mid: g(mid), hor: g(hor, 0.9), lit: mix(lit, shade, w.grey * 0.72).map((v) => v * dim), shade: g(shade, 0.5), cl: g(cl), cd: g(cd), water: g(water, 0.8), lamp: Math.max(0, Math.min(1, (3 - sun.alt / D2R) / 9 + (wx === "clear" ? 0 : 0.15))) };
}
