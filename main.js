// Web de Tulio Di Lorenzo: recorrido de un cuadro por gesto y visor de obra.
document.addEventListener("DOMContentLoaded", () => {
  const botones = [...document.querySelectorAll(".obra__abrir")];
  const obras = botones.map((b) => {
    const li = b.closest("[data-obra]");
    const img = b.querySelector("img");
    return {
      src: img.getAttribute("src"),
      alt: img.getAttribute("alt"),
      titulo: li.querySelector(".obra__titulo").textContent,
      datos: li.querySelector(".obra__datos").textContent,
      boton: b,
    };
  });

  /* ---------- Visor ---------- */
  const visor = document.querySelector(".visor");
  const vImg = visor.querySelector(".visor__img");
  const vTitulo = visor.querySelector(".visor__titulo");
  const vDatos = visor.querySelector(".visor__datos");
  const vCuenta = visor.querySelector(".visor__cuenta");
  let actual = 0;

  const pintar = (i) => {
    const o = obras[i];
    vImg.src = o.src;
    vImg.alt = o.alt;
    vTitulo.textContent = o.titulo;
    vDatos.textContent = o.datos;
    vCuenta.textContent = `${i + 1} / ${obras.length}`;
  };

  const mostrar = (i, animar) => {
    actual = (i + obras.length) % obras.length;
    const reducir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animar || reducir) return pintar(actual);
    vImg.classList.add("cambiando");
    setTimeout(() => {
      pintar(actual);
      const listo = () => requestAnimationFrame(() => vImg.classList.remove("cambiando"));
      vImg.complete ? listo() : vImg.addEventListener("load", listo, { once: true });
    }, 140);
  };

  botones.forEach((b, i) =>
    b.addEventListener("click", () => {
      mostrar(i, false);
      visor.showModal();
    })
  );

  visor.addEventListener("close", () => {
    ir(actual + 1);
    obras[actual].boton.focus({ preventScroll: true });
  });

  visor.querySelector(".visor__cerrar").addEventListener("click", () => visor.close());
  visor.querySelector(".visor__ant").addEventListener("click", () => mostrar(actual - 1, true));
  visor.querySelector(".visor__sig").addEventListener("click", () => mostrar(actual + 1, true));

  // Clic en el fondo (fuera de la imagen y de los controles) cierra
  visor.addEventListener("click", (e) => {
    if (e.target === visor || e.target.classList.contains("visor__escenario")) visor.close();
  });

  visor.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") mostrar(actual - 1, true);
    if (e.key === "ArrowRight") mostrar(actual + 1, true);
  });

  // Deslizar en pantallas táctiles
  let x0 = null;
  visor.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") x0 = e.clientX; });
  visor.addEventListener("pointerup", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1), true);
  });

  /* ---------- Recorrido ----------
     Escenas: 0 portada · 1…N pinturas · N+1 sobre mí · N+2 contacto.
     `pos` es la única fuente de verdad: el dedo la mueve 1:1 y al soltar la termina un resorte. */
  const raiz = document.documentElement;
  const N = obras.length;
  const ULTIMA = N + 2;
  const cabecera = document.querySelector(".cabecera");
  const portada = document.querySelector(".portada");
  const hueco = document.querySelector(".portada__hueco");
  const sobre = document.querySelector(".sobre");
  const final = document.querySelector(".final");
  const luz = document.querySelector(".luz");
  const cuadros = [...document.querySelectorAll(".obra")];
  const rotulo = document.querySelector(".rotulo");
  const rTexto = rotulo.querySelector(".rotulo__texto");
  const rTitulo = rotulo.querySelector(".rotulo__titulo");
  const rDatos = rotulo.querySelector(".rotulo__datos");
  const rNum = rotulo.querySelector(".rotulo__num");
  const enlaces = [...document.querySelectorAll(".cabecera__nav a[href^='#']")];
  const reducir = matchMedia("(prefers-reduced-motion: reduce)");
  const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  raiz.classList.add("recorrido");
  rotulo.hidden = false;
  rotulo.querySelector(".rotulo__total").textContent = `/ ${N}`;
  [portada, sobre, final].forEach((e) => e.classList.add("escena"));
  sobre.tabIndex = -1;
  cuadros.forEach((c) => {
    const img = c.querySelector("img");
    c.style.setProperty("--r", img.getAttribute("width") / img.getAttribute("height"));
  });

  let escena = 0, pos = 0, vel = 0, meta = 0, rafId = 0, previo = 0;
  let entrada = 1; // 0→1 al terminar la pantalla de carga
  let origen = null; // de dónde sale el primer cuadro en la portada

  const medir = () => {
    portada.style.transform = "none";
    const h = hueco.getBoundingClientRect();
    const c = cuadros[0];
    const cy = parseFloat(getComputedStyle(c).top);
    origen = { x: h.left + h.width / 2 - innerWidth / 2, y: h.top + h.height / 2 - cy, s: h.width / c.offsetWidth };
    dibujar();
  };

  const verEscena = (el, d, alto) => {
    const o = limitar(1 - Math.abs(d) * 1.7);
    el.style.visibility = o > 0 ? "visible" : "hidden";
    el.style.opacity = o;
    el.style.transform = `translate3d(0, ${d * alto * 0.55}px, 0)`;
  };

  const dibujar = () => {
    const alto = innerHeight;
    verEscena(portada, 0 - pos, alto);
    verEscena(sobre, N + 1 - pos, alto);
    verEscena(final, N + 2 - pos, alto);

    // La luz se enciende al entrar en la galería y baja apenas mientras cambia el cuadro
    const paso = Math.abs(pos - Math.round(pos)) * 2;
    const sala = limitar(pos) * limitar(N + 1 - pos);
    luz.style.opacity = sala * (1 - 0.35 * paso * paso);
    rotulo.style.opacity = limitar(sala * 2 - 1);

    cuadros.forEach((c, i) => {
      const d = i + 1 - pos;
      const a = Math.abs(d);
      const enPortada = i === 0 && d > 0;
      // Hacia la portada o hacia "sobre mí" los vecinos se apagan del todo
      const borde = enPortada ? 1 : i === 0 && d <= 0 ? 1 : limitar(pos);
      const visible = (enPortada ? d <= 1.02 : a < 1.9) && borde > 0 && pos < N + 0.999;
      c.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      if (enPortada) {
        const m = limitar(d, -0.2, 1.2);
        c.style.transform = `translate3d(${origen.x * m}px, ${origen.y * m + (1 - entrada) * 24}px, 0) scale(${1 + (origen.s - 1) * m}) rotateY(${Math.sin(limitar(d) * Math.PI) * -16}deg)`;
        c.style.setProperty("--sombra", 0);
        c.style.opacity = entrada;
      } else {
        const g = limitar(d, -1.9, 1.9);
        c.style.transform = `translate3d(0, ${g * alto * 0.66}px, ${-a * 260}px) rotateX(${g * -42}deg)`;
        c.style.setProperty("--sombra", limitar(a * 0.72));
        c.style.opacity = limitar((1.9 - a) * 1.6) * borde * limitar((N + 1 - pos) * 1.7);
      }
      c.style.zIndex = 10 - Math.round(a * 4);
    });
  };

  /* Rótulo: el texto viejo sale y el nuevo entra en la dirección del gesto */
  let animRotulo = null;
  const rotular = (i, sentido) => {
    const poner = () => {
      rTitulo.textContent = obras[i].titulo;
      rDatos.textContent = obras[i].datos;
      rNum.textContent = i + 1;
    };
    animRotulo?.cancel();
    if (!sentido || reducir.matches) return poner();
    const partes = [rTexto, rNum];
    const salir = partes.map((p) => p.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${-14 * sentido}px)` }], { duration: 130, easing: "ease-out", fill: "forwards" }));
    let entrar = [];
    let vivo = true;
    animRotulo = { cancel: () => { vivo = false; [...salir, ...entrar].forEach((a) => a.cancel()); } };
    salir[0].finished.then(() => {
      if (!vivo) return;
      poner();
      salir.forEach((a) => a.cancel());
      entrar = partes.map((p) => p.animate([{ opacity: 0, transform: `translateY(${20 * sentido}px)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }));
    }).catch(() => {});
  };

  const estado = () => {
    portada.inert = escena !== 0;
    sobre.inert = escena !== N + 1;
    final.inert = escena !== N + 2;
    rotulo.inert = escena < 1 || escena > N;
    cuadros.forEach((c, i) => {
      const activo = escena === i + 1 || (escena === 0 && i === 0);
      c.inert = !activo;
      c.classList.toggle("actual", activo);
    });
    cabecera.classList.toggle("solida", escena === N + 1); // el texto pasa por detrás del menú
    const seccion = escena === 0 ? -1 : escena <= N ? 0 : escena - N;
    enlaces.forEach((a, i) => (i === seccion ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };

  const animar = (ahora) => {
    const dt = Math.min(0.032, previo ? (ahora - previo) / 1000 : 1 / 60);
    previo = ahora;
    // Resorte casi crítico (respuesta ≈ 0,6 s), en subpasos para que sea estable
    for (let i = 0; i < 4; i++) {
      vel += (-105 * (pos - meta) - 18.8 * vel) * (dt / 4);
      pos += vel * (dt / 4);
    }
    if (Math.abs(pos - meta) < 0.0006 && Math.abs(vel) < 0.004) {
      pos = meta; vel = 0; rafId = 0;
      return dibujar();
    }
    dibujar();
    rafId = requestAnimationFrame(animar);
  };
  const soltar = () => {
    if (reducir.matches) { pos = meta; vel = 0; return dibujar(); }
    if (!rafId) { previo = 0; rafId = requestAnimationFrame(animar); }
  };

  function ir(destino, saltando) {
    destino = limitar(destino, 0, ULTIMA);
    if (destino !== escena) {
      const sentido = Math.sign(destino - escena);
      if (destino === N + 1 && sentido > 0) sobre.scrollTop = 0;
      const obra = limitar(destino, 1, N) - 1;
      rotular(obra, escena >= 1 && escena <= N && destino >= 1 && destino <= N ? sentido : 0);
      // En los saltos largos (menú) no se recorren todos los cuadros: se llega desde el vecino
      if (saltando && Math.abs(destino - pos) > 1.5) { pos = destino - sentido; vel = 0; }
      escena = destino;
      estado();
    }
    meta = escena;
    soltar();
  }

  const puedeDesplazar = (dir) =>
    escena === N + 1 && (dir > 0 ? sobre.scrollTop + sobre.clientHeight < sobre.scrollHeight - 2 : sobre.scrollTop > 1);

  /* Ruedita y trackpad: un gesto = un cuadro. La inercia del trackpad no cuenta como gesto nuevo. */
  let ultimo = 0, bloqueo = 0, media = 0, deltaPrevio = 0, acumulado = 0, leyendo = false;
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || visor.open) return;
    const crudo = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const delta = crudo * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
    if (!delta) return;
    const ahora = performance.now();
    const pausa = ahora - ultimo;
    const fuerza = Math.abs(delta);
    const dir = Math.sign(delta);
    const muesca = e.deltaMode === 1 || (fuerza >= 50 && fuerza === Math.abs(deltaPrevio));
    const nuevo = pausa > 140 || dir !== Math.sign(deltaPrevio);
    const impulso = fuerza > media * 1.7 + 6;
    ultimo = ahora;
    deltaPrevio = delta;
    media = nuevo ? fuerza : media * 0.7 + fuerza * 0.3;
    if (nuevo) { acumulado = 0; leyendo = false; }

    if (puedeDesplazar(dir)) { leyendo = true; return; }
    e.preventDefault();
    if (leyendo) return; // llegó al final del texto: hace falta otro gesto para seguir
    if (ahora < bloqueo) return;
    if (!nuevo && !muesca && !impulso && bloqueo && acumulado === Infinity) return;
    if (acumulado === Infinity) acumulado = 0;
    acumulado += delta;
    if (Math.abs(acumulado) < 12) return;
    acumulado = Infinity;
    bloqueo = ahora + 320;
    ir(escena + dir);
  }, { passive: false });

  /* Táctil: el cuadro sigue al dedo; al soltar pasa uno. Un toque arriba o abajo también cambia. */
  let toque = null;
  addEventListener("touchstart", (e) => {
    if (visor.open || e.touches.length > 1) { toque = null; return; }
    const p = e.touches[0];
    toque = { x: p.clientX, y: p.clientY, y0: p.clientY, pos, t: performance.now(), v: 0, ty: performance.now(), modo: "", control: !!e.target.closest("a, .rotulo__btn") };
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!toque || visor.open) return;
    const p = e.touches[0];
    const dy = p.clientY - toque.y0;
    if (!toque.modo) {
      if (Math.hypot(p.clientX - toque.x, dy) < 6) return;
      toque.modo = puedeDesplazar(-Math.sign(dy)) ? "leer" : "mover";
      if (toque.modo === "mover") { cancelAnimationFrame(rafId); rafId = 0; vel = 0; toque.pos = pos; toque.y0 = p.clientY; toque.y = p.clientY; return e.preventDefault(); }
    }
    if (toque.modo === "leer") return;
    e.preventDefault();
    const ahora = performance.now();
    const dt = Math.max(1, ahora - toque.ty);
    toque.v = toque.v * 0.4 + ((p.clientY - toque.y) / dt) * 0.6;
    toque.y = p.clientY;
    toque.ty = ahora;
    if (reducir.matches) return;
    let nueva = toque.pos - dy / (innerHeight * 0.66);
    nueva = limitar(nueva, escena - 1, escena + 1);
    if (nueva < 0) nueva *= 0.2;
    if (nueva > ULTIMA) nueva = ULTIMA + (nueva - ULTIMA) * 0.2;
    pos = nueva;
    dibujar();
  }, { passive: false });
  const levantar = (e) => {
    const q = toque;
    toque = null;
    if (!q || visor.open || q.modo === "leer") return;
    if (q.modo === "mover") {
      const dy = q.y - q.y0;
      const v = performance.now() - q.ty > 80 ? 0 : q.v;
      vel = -v * 1000 / (innerHeight * 0.66);
      const pasa = e.type !== "touchcancel" && (Math.abs(v) > 0.3 || Math.abs(dy) > innerHeight * 0.12) && (Math.abs(v) <= 0.3 || Math.sign(v) === Math.sign(dy));
      return ir(escena + (pasa ? -Math.sign(dy) : 0));
    }
    // Toque simple: mitad de abajo avanza, mitad de arriba vuelve
    if (e.type === "touchend" && !q.control && escena <= N && performance.now() - q.t < 400) {
      e.preventDefault();
      ir(escena + (escena === 0 || q.y0 > innerHeight / 2 ? 1 : -1));
    }
  };
  addEventListener("touchend", levantar, { passive: false });
  addEventListener("touchcancel", levantar);

  /* Teclado */
  addEventListener("keydown", (e) => {
    if (visor.open || e.altKey || e.ctrlKey || e.metaKey) return;
    const enBoton = e.target.closest?.("button, a");
    const dir = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key] ?? (e.key === " " && !enBoton ? (e.shiftKey ? -1 : 1) : 0);
    if (dir) {
      if (puedeDesplazar(dir)) {
        sobre.focus({ preventScroll: true });
        return;
      }
      e.preventDefault();
      if (!e.repeat) ir(escena + dir);
    } else if (e.key === "Home") ir(0, true);
    else if (e.key === "End") ir(ULTIMA, true);
  });

  rotulo.querySelector(".rotulo__ant").addEventListener("click", () => ir(escena - 1));
  rotulo.querySelector(".rotulo__sig").addEventListener("click", () => ir(escena + 1));

  /* Enlaces del menú */
  const anclas = { "#inicio": 0, "#obra": 1, "#sobre-mi": N + 1, "#contacto": N + 2 };
  document.querySelectorAll("a[href^='#']").forEach((a) =>
    a.addEventListener("click", (e) => {
      const destino = anclas[a.getAttribute("href")];
      if (destino === undefined) return;
      e.preventDefault();
      history.replaceState(null, "", destino ? a.getAttribute("href") : location.pathname + location.search);
      ir(destino, true);
    })
  );
  addEventListener("hashchange", () => { if (location.hash in anclas) ir(anclas[location.hash], true); });

  addEventListener("resize", medir);
  rotular(0, 0);
  if (location.hash in anclas) {
    escena = pos = meta = anclas[location.hash];
    rotular(limitar(escena, 1, N) - 1, 0);
  }
  scrollTo(0, 0);
  estado();
  medir();

  iniciarCarga((conFirma) => {
    if (!conFirma) return;
    // La portada aparece alrededor de la firma
    const curva = "cubic-bezier(0.23, 1, 0.32, 1)";
    [document.querySelector(".cabecera"), ...portada.querySelectorAll(".portada__texto > :not(h1)")].forEach((el, i) =>
      el.animate([{ opacity: 0, transform: `translateY(${i ? 14 : 0}px)` }, { opacity: 1, transform: "none" }], { duration: 700, delay: 60 * i, easing: curva, fill: "backwards" })
    );
    const t0 = performance.now();
    entrada = 0;
    const mostrarCuadro = () => {
      const p = limitar((performance.now() - t0 - 200) / 800);
      entrada = 1 - (1 - p) ** 4;
      if (!rafId) dibujar();
      if (p < 1) requestAnimationFrame(mostrarCuadro);
    };
    dibujar();
    mostrarCuadro();
  });
});
