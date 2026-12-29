// SPDX-License-Identifier: GPL-3.0-or-later
// Content hash expected by the mapping engine: MD5 (RFC 1321) of JSON with sorted keys. Browsers have no built-in MD5.
export function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join() + ']';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stable(value[k])).join() + '}';
}
const TURNS = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
const ADD = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
export function md5(text) {
  const bytes = new TextEncoder().encode(text);
  const data = new DataView(new ArrayBuffer(((bytes.length + 8 >> 6) + 1) * 64));
  bytes.forEach((b, i) => data.setUint8(i, b));
  data.setUint8(bytes.length, 0x80);
  data.setUint32(data.byteLength - 8, bytes.length * 8, true);
  const sum = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476].map(n => n | 0);
  for (let start = 0; start < data.byteLength; start += 64) {
    let [a, b, c, d] = sum;
    for (let i = 0; i < 64; i++) {
      const round = i >> 4;
      const mix = [(b & c) | (~b & d), (d & b) | (~d & c), b ^ c ^ d, c ^ (b | ~d)][round];
      const word = [i, 5 * i + 1, 3 * i + 5, 7 * i][round] % 16;
      const n = a + mix + ADD[i] + data.getInt32(start + word * 4, true) | 0, turn = TURNS[round][i % 4];
      [a, d, c, b] = [d, c, b, b + (n << turn | n >>> 32 - turn) | 0];
    }
    [a, b, c, d].forEach((n, i) => { sum[i] = sum[i] + n | 0; });
  }
  const out = new DataView(new ArrayBuffer(16));
  sum.forEach((n, i) => out.setInt32(i * 4, n, true));
  return Array.from(new Uint8Array(out.buffer), b => b.toString(16).padStart(2, '0')).join('');
}
