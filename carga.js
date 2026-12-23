// Pantalla de carga: la firma se escribe sola mientras sube el porcentaje.
// Aparece una vez por visita y se puede saltar con un toque, una tecla o la ruedita.
window.iniciarCarga = (alTerminar) => {
  const raiz = document.documentElement;
  if (!raiz.classList.contains("cargando")) return alTerminar();

  const { w, h, letras } = window.FIRMA;
  const destino = document.querySelector(".portada__nombre img").getBoundingClientRect();
  const capa = document.createElement("div");
  capa.className = "carga";
  capa.setAttribute("role", "progressbar");
  capa.setAttribute("aria-label", "Cargando");
  capa.innerHTML = '<div class="carga__fondo"></div><canvas class="carga__firma"></canvas><p class="carga__cuenta" aria-hidden="true">0%</p>';
  document.body.append(capa);
  const [fondo, lienzo, cuenta] = capa.children;

  /* Tamaño: centrada y grande al escribir, después viaja a su lugar en la portada */
  const escala = Math.min(1.3, (innerWidth * 0.88) / destino.width, (innerHeight * 0.72) / destino.height);
  const x0 = (innerWidth - destino.width * escala) / 2;
  const y0 = (innerHeight - destino.height * escala) / 2 - innerHeight * 0.03;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const k = (destino.width * escala * dpr) / w;
  const crear = () => Object.assign(document.createElement("canvas"), { width: Math.ceil(w * k), height: Math.ceil(h * k) });
  Object.assign(lienzo, { width: Math.ceil(w * k), height: Math.ceil(h * k) });
  lienzo.style.width = `${destino.width}px`;
  const ubicar = (m) => {
    const s = 1 + (escala - 1) * (1 - m);
    lienzo.style.transform = `translate(${x0 + (destino.left - x0) * m}px, ${y0 + (destino.top - y0) * m}px) scale(${s})`;
  };
  ubicar(0);

  const tinta = getComputedStyle(raiz).getPropertyValue("--tinta").trim();
  const ctx = lienzo.getContext("2d");
  const seco = crear().getContext("2d");
  const trazo = crear().getContext("2d");
  const recorte = crear().getContext("2d");
  [seco, trazo, recorte].forEach((c) => { c.fillStyle = c.strokeStyle = tinta; c.lineCap = "round"; });

  /* Ritmo: los trazos largos van más rápido, con una pausa mínima al levantar la pluma */
  const pasos = [];
  let t = 0;
  letras.forEach((l, i) => {
    l.forma = new Path2D(l.d);
    l.s.forEach((p) => {
      let largo = 0;
      for (let j = 3; j < p.length; j += 3) largo += Math.hypot(p[j] - p[j - 3], p[j + 1] - p[j - 2]);
      const rubrica = i === letras.length - 1;
      const d = Math.pow(largo, 0.72) * (rubrica ? 0.8 : 1);
      t += rubrica ? 16 : 4;
      pasos.push({ l, p, t, d, n: p.length / 3, i: 0 });
      t += d;
    });
  });
  const total = t;
  const puntos = pasos.reduce((a, q) => a + q.n, 0);

  const limpiar = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); };
  const recortar = (l) => {
    limpiar(recorte);
    recorte.drawImage(trazo.canvas, 0, 0);
    recorte.globalCompositeOperation = "destination-in";
    recorte.setTransform(k, 0, 0, k, 0, 0);
    recorte.fill(l.forma);
    recorte.globalCompositeOperation = "source-over";
    return recorte.canvas;
  };
  let letra = null;
  const secar = () => {
    if (!letra) return;
    seco.setTransform(k, 0, 0, k, 0, 0);
    seco.fill(letra.forma);
    limpiar(trazo);
    letra = null;
  };
  const escribir = (ahora) => {
    for (const q of pasos) {
      if (ahora < q.t) break;
      if (q.i >= q.n) continue;
      if (letra !== q.l) { secar(); letra = q.l; }
      const p = Math.min(1, (ahora - q.t) / q.d);
      const e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2;
      const hasta = p >= 1 ? q.n : Math.floor((0.35 * p + 0.65 * e) * q.n);
      trazo.setTransform(k, 0, 0, k, 0, 0);
      for (; q.i < hasta; q.i++) {
        const a = Math.max(0, q.i - 1) * 3, b = q.i * 3;
        trazo.lineWidth = 2 * (q.p[b + 2] * 1.25 + 2);
        trazo.beginPath();
        trazo.moveTo(q.p[a], q.p[a + 1]);
        trazo.lineTo(q.p[b] + 0.01, q.p[b + 1]);
        trazo.stroke();
      }
    }
    if (ahora >= total) secar();
    limpiar(ctx);
    ctx.drawImage(seco.canvas, 0, 0);
    if (letra) ctx.drawImage(recortar(letra), 0, 0);
    return pasos.reduce((a, q) => a + q.i, 0) / puntos;
  };

  /* Carga real: la firma no pasa del 85% hasta tener listas las primeras imágenes y las fuentes */
  let listo = false;
  const imagenes = [...document.querySelectorAll(".galeria img")].slice(0, 4);
  Promise.race([
    Promise.all([document.fonts.ready, ...imagenes.map((i) => i.decode().catch(() => {}))]),
    new Promise((r) => setTimeout(r, 8000)),
  ]).then(() => { listo = true; });

  const DURACION = 4200;
  let avance = 0, previo = 0, fin = 0, salida = false;
  const saltar = (e) => { if (e.type === "wheel" || e.type === "touchmove") e.preventDefault(); e.stopPropagation(); avance = 1; listo = true; };
  const eventos = ["pointerdown", "keydown", "wheel", "touchmove"];
  eventos.forEach((ev) => addEventListener(ev, saltar, { capture: true, passive: false }));

  const suave = (x) => (x < 0.5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4);
  const cuadro = (ahora) => {
    const dt = previo ? Math.min(50, ahora - previo) : 0;
    previo = ahora;
    if (!fin) {
      avance = Math.min(listo ? 1 : 0.85, avance + dt / DURACION);
      const pct = Math.floor(escribir(avance * total) * 100);
      cuenta.textContent = `${pct}%`;
      capa.setAttribute("aria-valuenow", pct);
      if (avance >= 1) fin = ahora;
    } else {
      const s = ahora - fin - 350;
      if (s > 0) {
        if (!salida) {
          salida = true;
          eventos.forEach((ev) => removeEventListener(ev, saltar, { capture: true }));
        }
        ubicar(suave(Math.min(1, s / 900)));
        cuenta.style.opacity = Math.max(0, 1 - s / 220);
        if (s > 480 && raiz.classList.contains("cargando")) {
          raiz.classList.remove("cargando");
          fondo.style.display = "none";
          document.querySelector(".portada__nombre img").style.opacity = 0;
          alTerminar(true);
        }
        if (s >= 900) {
          document.querySelector(".portada__nombre img").style.opacity = "";
          capa.remove();
          try { sessionStorage.setItem("firma", "1"); } catch {}
          return;
        }
      }
    }
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
};
