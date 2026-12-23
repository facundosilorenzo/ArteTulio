// Pantalla de carga: la firma de Tulio se pinta sola mientras sube el porcentaje.
// Aparece una vez por visita y se puede saltar con un toque, una tecla o la ruedita.
window.iniciarCarga = (alTerminar) => {
  const raiz = document.documentElement;
  if (!raiz.classList.contains("cargando")) return alTerminar();

  const { w, h, pasos, pintar } = window.FIRMA;
  const destino = document.querySelector(".portada__nombre img").getBoundingClientRect();
  const capa = document.createElement("div");
  capa.className = "carga";
  capa.setAttribute("role", "progressbar");
  capa.setAttribute("aria-label", "Cargando");
  capa.innerHTML = '<div class="carga__fondo"></div><canvas class="carga__firma"></canvas><p class="carga__cuenta" aria-hidden="true">0%</p>';
  document.body.append(capa);
  const [fondo, lienzo, cuenta] = capa.children;

  /* Tamaño: centrada y grande al escribir, después viaja a su lugar en la portada */
  const escala = Math.min(1.3, (innerWidth * 0.88) / destino.width, (innerHeight * 0.66) / destino.height);
  const x0 = (innerWidth - destino.width * escala) / 2;
  const y0 = (innerHeight - destino.height * escala) / 2 - innerHeight * 0.03;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const k = (destino.width * escala * dpr) / w;
  Object.assign(lienzo, { width: Math.ceil(w * k), height: Math.ceil(h * k) });
  lienzo.style.width = `${destino.width}px`;
  const ubicar = (m) => {
    const s = 1 + (escala - 1) * (1 - m);
    lienzo.style.transform = `translate(${x0 + (destino.left - x0) * m}px, ${y0 + (destino.top - y0) * m}px) scale(${s})`;
  };
  ubicar(0);

  const ctx = lienzo.getContext("2d");

  /* Ritmo de la mano: los trazos largos van más rápido, con una pausa al levantar el pincel */
  let total = 0;
  pasos.forEach((q, i) => {
    total += i ? 3.2 : 0;
    q.t = total;
    q.d = Math.max(2.2, q.largo ** 0.62);
    total += q.d;
  });
  const largos = pasos.reduce((a, q) => a + q.largo, 0);
  const escribir = (ahora) => {
    let hecho = 0;
    for (const q of pasos) {
      const p = Math.min(1, Math.max(0, (ahora - q.t) / q.d));
      if (!p) break;
      const e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2;
      const s = 0.3 * p + 0.7 * e;
      pintar(ctx, k, q, p >= 1 ? Infinity : s * q.n);
      hecho += s * q.largo;
    }
    return ahora >= total ? 1 : hecho / largos;
  };

  /* Carga real: la firma no pasa del 85% hasta tener listas las primeras imágenes y las fuentes */
  let listo = false;
  const imagenes = [document.querySelector(".portada__nombre img"), ...[...document.querySelectorAll(".galeria img")].slice(0, 4)];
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
