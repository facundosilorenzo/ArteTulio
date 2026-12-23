// Firma real de Tulio ("tulio D.L."), calcada de una foto de uno de sus cuadros.
// Cada trazo es una lista de puntos [x, y, radio del pincel] en el orden en que se firma.
window.FIRMA = (() => {
  const trazos = [
    // t
    [[14, 40.5, 1.2], [16.5, 45, 3], [20, 52, 4], [22, 60, 4], [23, 68, 3.7], [24, 78, 3.1], [26, 88, 2.4], [28.8, 100, 1.8], [31, 111, 1.5], [33.6, 122, 1.4], [36, 135, 0.7]],
    [[9.8, 70.5, 1.7], [18, 66.5, 2.3], [25, 62.5, 2.8], [31, 58, 2], [36, 54, 1.1], [42, 49.5, 0.5]],
    // u
    [[38.8, 78, 1], [39.8, 90, 1.4], [41, 101, 1.6], [42.4, 111, 2], [45, 120, 2.2], [49, 124.8, 1.9], [51.8, 120, 1.2], [53, 112, 1.8], [54.6, 104, 3], [54.4, 94, 3.9], [53.6, 80, 3.4], [52, 64.5, 2]],
    // l
    [[57, 25.5, 1.7], [59, 35, 3.9], [61, 45, 4.1], [62, 55, 3.3], [62.6, 65, 2.7], [64, 78, 2.7], [65.4, 90, 2.4], [67, 100, 2], [69.2, 110, 2], [72.4, 125, 0.7]],
    // i
    [[73.2, 64, 1.3], [75, 72, 2.3], [77.8, 84, 2.6], [80, 96, 2.6], [81.2, 105, 2.2], [82.4, 115, 0.9]],
    [[70.6, 51.4, 2.3], [73, 51, 2.7], [75.6, 50.8, 2.6]],
    // o
    [[90, 59, 1.3], [88.4, 68, 2.1], [87.7, 80, 2.5], [88.2, 92, 2.7], [90.4, 103, 2.8], [95, 110.5, 1.9], [99.8, 112, 1.4], [103, 105.5, 1.4], [103.8, 95, 1.6], [102, 84, 1.9], [98, 75, 2], [93.4, 68, 1.8], [89.8, 62.5, 1.1]],
    // D (la panza se cierra redonda en la base; en el cuadro queda más abierta)
    [[106, 33, 2.4], [111.4, 45, 3.8], [114.6, 58, 3.5], [117.2, 72, 3.1], [119.2, 85, 2.6], [121, 98, 2.4], [122.6, 108, 2.3], [123.4, 114, 1.5]],
    [[97.5, 24, 2.3], [104, 27.2, 3.7], [112, 30.8, 3.9], [120.5, 36.6, 3.6], [127.5, 46, 3.2], [132, 58, 2.9], [134.8, 71, 2.7], [135.8, 84, 2.6], [134.6, 96, 2.5], [131, 106, 2.4], [126, 112.4, 2], [120.6, 115, 1.2]],
    [[143.4, 104, 1.1], [146, 108, 1.6], [149, 112.6, 1.1]],
    // L
    [[137, 13.5, 2.9], [137.6, 24, 3.5], [139.2, 34, 2.9], [142, 45, 2.5], [145, 58, 2.1], [147, 70, 1.8], [148.6, 82, 1.7], [151, 90, 1.7], [156, 94.6, 1.5], [162, 96, 2], [167.6, 95, 2.5], [171.4, 90.6, 1.6]],
    [[178, 87.2, 1.2], [181, 85.8, 1.9], [184.2, 85, 1.7]],
  ];
  const GIRO = (10 * Math.PI) / 180; // la foto está girada: endereza el renglón
  const w = 173, h = 109;
  const girar = ([x, y, r]) => {
    const a = x - 92, b = y - 74;
    return [a * Math.cos(GIRO) - b * Math.sin(GIRO) + 82, a * Math.sin(GIRO) + b * Math.cos(GIRO) + 56, r];
  };

  // Azar con semilla fija: la firma animada y la imagen de la portada salen iguales
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const tabla = Array.from({ length: 4096 }, azar);
  const ruido = (x) => {
    const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t);
    return tabla[i & 4095] * (1 - u) + tabla[(i + 1) & 4095] * u;
  };

  const curva = (P) => {
    const Q = [P[0], ...P, P[P.length - 1]], fino = [], o = [];
    for (let i = 1; i < Q.length - 2; i++)
      for (let k = 0; k < 24; k++) {
        const t = k / 24;
        fino.push([0, 1, 2].map((z) => 0.5 * (2 * Q[i][z] + (Q[i + 1][z] - Q[i - 1][z]) * t + (2 * Q[i - 1][z] - 5 * Q[i][z] + 4 * Q[i + 1][z] - Q[i + 2][z]) * t * t + (3 * Q[i][z] - Q[i - 1][z] - 3 * Q[i + 1][z] + Q[i + 2][z]) * t ** 3)));
      }
    fino.push(P[P.length - 1]);
    o.push(fino[0]);
    for (const p of fino) if (Math.hypot(p[0] - o[o.length - 1][0], p[1] - o[o.length - 1][1]) >= 0.45) o.push(p);
    return o;
  };

  // Convierte cada trazo en pinceladas: un cuerpo de óleo y encima las cerdas, que dejan vetas y puntas secas
  const pasos = trazos.map((T, ti) => {
    const p = curva(T.map(girar));
    const n = p.length;
    const normal = p.map((_, i) => {
      const a = p[Math.max(0, i - 2)], b = p[Math.min(n - 1, i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
    });
    const seg = [];
    const color = (v, crema) => `rgb(${[243 * v, 239 * v, (229 - crema * 26) * v].map((c) => Math.min(255, c) | 0)})`;
    for (let i = 1; i < n; i++) seg.push([i, 1.35 * Math.min(p[i][2], p[i - 1][2]) * Math.min(1, 0.3 + i / 8, 0.3 + (n - i) / 8), color(0.84, 0.55), p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]]);
    const cerdas = 26;
    for (let c = 0; c < cerdas; c++) {
      const orden = (c * 11) % cerdas; // salteadas, para que las vetas se crucen
      const u = (orden / (cerdas - 1)) * 2 - 1;
      const sd = ti * 131 + orden * 17.3;
      const tono = 0.76 + 0.32 * ruido(sd) + (Math.abs(u) > 0.8 ? 0.05 : 0);
      const desde = Math.floor(ruido(sd + 5) * 4), hasta = n - Math.floor(ruido(sd + 9) * 7);
      let antes = null;
      for (let i = desde; i < hasta; i++) {
        const seca = ruido(sd + 40 + i * 0.09) * (0.45 + 0.55 * (i / n)) + Math.abs(u) ** 5 * 0.22;
        if (seca > 0.72) { antes = null; continue; }
        const r = p[i][2] * (1 + 0.1 * (ruido(ti * 50 + i * 0.12) - 0.5));
        const q = u * r + (ruido(sd + i * 0.2) - 0.5) * 0.22;
        const punto = [p[i][0] + normal[i][0] * q, p[i][1] + normal[i][1] * q];
        if (antes) seg.push([i + r * 1.7 + 1 + 2.5 * ruido(sd + 70), 0.14 + r * 0.115, color(tono + 0.1 * (ruido(sd + 90 + i * 0.05) - 0.5), ruido(sd + 3)), ...antes, ...punto]);
        antes = punto;
      }
    }
    seg.sort((a, b) => a[0] - b[0]);
    let largo = 0;
    for (let i = 1; i < n; i++) largo += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return { seg, n: n + 12, largo, i: 0 };
  });

  // Pinta en `c` (escala k) los tramos del trazo `t` hasta la posición `s`
  const pintar = (c, k, t, s) => {
    c.setTransform(k, 0, 0, k, 0, 0);
    c.lineCap = "round";
    for (; t.i < t.seg.length && t.seg[t.i][0] <= s; t.i++) {
      const [, ancho, tinta, x0, y0, x1, y1] = t.seg[t.i];
      c.lineWidth = ancho;
      c.strokeStyle = tinta;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
  };
  return { w, h, pasos, pintar };
})();
