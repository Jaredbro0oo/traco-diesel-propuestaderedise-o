/* Tracto Diesel · rediseño (vista previa) */
{
  const D = window.TD;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const wa = t => "https://wa.me/" + (D.WA || "") + "?text=" + encodeURIComponent(t);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Enlaces de WhatsApp con mensaje ya escrito
  $$("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa || "Hola Tracto Diesel, quiero cotizar un repuesto."); a.target = "_blank"; a.rel = "noopener"; });

  // Menú móvil
  const mb = $(".menu-btn"), hd = $("header.site");
  if (mb) {
    mb.addEventListener("click", () => {
      document.documentElement.style.setProperty("--navtop", hd.getBoundingClientRect().bottom + "px");
      const o = document.body.classList.toggle("nav-open"); mb.setAttribute("aria-expanded", o);
    });
    $$("nav.main a").forEach(a => a.addEventListener("click", () => { document.body.classList.remove("nav-open"); mb.setAttribute("aria-expanded", "false"); }));
  }

  // Aparición al hacer scroll
  const rv = $$(".rv");
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(el => el.classList.add("in"));

  // Contadores
  $$("[data-n]").forEach(el => {
    const fin = +el.dataset.n, pre = el.dataset.pre || "", fmt = n => pre + n.toLocaleString("es-EC");
    if (reduce) { el.textContent = fmt(fin); return; }
    const io2 = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; io2.disconnect();
      const t0 = performance.now();
      const f = t => { const p = Math.min(1, (t - t0) / 1400); el.textContent = fmt(Math.round(fin * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    });
    io2.observe(el);
  });

  // Tarjeta de categoría
  const tarjeta = c => `<a class="cat" href="catalogo.html?cat=${c.id}"><div class="im"><img src="${D.IMG + c.img}" alt="${esc(c.nombre)}" loading="lazy"></div><div class="tx"><h3>${esc(c.nombre)}</h3><p>${esc(c.desc)}</p></div></a>`;

  // Pestañas de categorías en el inicio
  const cats = $("#cats");
  if (cats) {
    const tabs = $$(".tabs button");
    const pinta = g => { cats.innerHTML = D.categorias.filter(c => c.g === g).map(tarjeta).join(""); };
    tabs.forEach(b => b.addEventListener("click", () => { tabs.forEach(x => x.setAttribute("aria-selected", x === b)); pinta(b.dataset.g); }));
    pinta("repuestos");
  }

  // Marcas que atendemos (enlaces al buscador)
  const ml = $("#maquinas");
  if (ml) ml.innerHTML = D.maquinas.map(m => `<a href="catalogo.html?q=${encodeURIComponent(m.marca)}">${esc(m.marca)}</a>`).join("");

  /* ---------- Buscador ---------- */
  // Índice: una entrada por pieza, con su categoría
  const indice = [];
  D.categorias.forEach(c => c.piezas.forEach(p => indice.push({ pieza: p, cat: c, txt: norm(p + " " + c.nombre + " " + c.claves) })));

  function buscar(q, grupo) {
    const nq = norm(q);
    let toks = nq ? nq.split(" ") : [];
    // Máquina o marca de equipo mencionada
    let maq = null;
    D.maquinas.forEach(m => {
      const al = norm(m.alias).split(" ");
      if (toks.some(t => al.includes(t))) maq = m.marca;
      m.modelos.forEach(mo => { if (toks.includes(norm(mo).replace(/ /g, ""))) maq = maq || m.marca; });
    });
    const quitar = new Set([...D.maquinas.flatMap(m => norm(m.alias).split(" ")), ...D.maquinas.flatMap(m => m.modelos.map(x => norm(x))), "para", "de", "del", "la", "el", "los", "las", "y", "repuesto", "repuestos"]);
    const utiles = toks.filter(t => !quitar.has(t) && !/^\d+$/.test(t));
    // Posible código de repuesto: letras y números juntos o con guiones
    const codigo = /[a-z]*\d[\w-]*\d/i.test(q.trim()) && !maq ? q.trim() : null;
    let res = indice.filter(r => !grupo || grupo === "todo" || r.cat.g === grupo);
    if (utiles.length) {
      res = res.map(r => ({ r, s: utiles.reduce((a, t) => a + (r.txt.includes(t) ? (norm(r.pieza).includes(t) ? 3 : 1) : 0), 0) }))
        .filter(x => x.s >= Math.max(1, utiles.length)).sort((a, b) => b.s - a.s).map(x => x.r);
      const porNombre = res.filter(r => utiles.every(t => r.txt.includes(t)) && utiles.some(t => norm(r.pieza).includes(t)));
      const exactos = porNombre.filter(r => utiles.every(t => norm(r.pieza + " " + r.cat.nombre).includes(t)));
      if (exactos.length) res = exactos; else if (porNombre.length) res = porNombre;
    } else if (!maq && nq) res = [];
    return { res, maq, codigo, utiles };
  }

  const resEl = $("#resultados");
  if (resEl) {
    const p = new URLSearchParams(location.search);
    const inp = $("#q"), sumEl = $("#resumen");
    let grupo = "todo";
    const cat = p.get("cat");
    if (p.get("q")) inp.value = p.get("q");
    const resaltar = (txt, utiles) => utiles.reduce((h, t) => h.replace(new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>"), esc(txt));
    function pintar() {
      const q = inp.value.trim();
      let html = "", n = 0;
      if (cat && !q) {
        const c = D.categorias.find(x => x.id === cat);
        if (c) {
          resEl.className = "resultados";
          sumEl.textContent = c.nombre + ": " + c.piezas.length + " líneas de producto";
          html = c.piezas.map(pz => fila(pz, c, [])).join("");
          resEl.innerHTML = html + destacada("¿Buscas algo de " + c.nombre.toLowerCase() + " que no está aquí?", "Hola Tracto Diesel, busco repuestos de " + c.nombre + ".");
          return;
        }
      }
      if (!q) {
        sumEl.textContent = "Todas las categorías";
        resEl.innerHTML = D.categorias.filter(c => grupo === "todo" || c.g === grupo).map(tarjeta).join("");
        resEl.className = "cats"; return;
      }
      resEl.className = "resultados";
      const { res, maq, codigo, utiles } = buscar(q, grupo);
      if (codigo) html += destacada("Código " + codigo, "Hola Tracto Diesel, quiero cotizar el repuesto con código " + codigo + ".", "Te confirmamos stock y precio de este código por WhatsApp.");
      if (maq && !utiles.length) {
        html += destacada("Repuestos para " + maq, "Hola Tracto Diesel, busco repuestos para mi equipo " + q + ".", "Elige una categoría o escríbenos el modelo y la pieza.");
        html += D.categorias.filter(c => c.g === "repuestos").map(c => fila(c.nombre, c, [], maq)).join("");
        n = 8;
      } else {
        html += res.map(r => fila(r.pieza, r.cat, utiles, maq)).join("");
        n = res.length;
      }
      if (!n && !codigo) html += destacada("No encontramos «" + q + "» en el catálogo en línea", "Hola Tracto Diesel, busco: " + q + ". ¿Lo tienen disponible?", "Tenemos más de 10.000 ítems en bodega. Escríbenos y un asesor lo busca por ti.");
      sumEl.textContent = n ? n + (n === 1 ? " resultado" : " resultados") + " para «" + q + "»" + (maq ? " · equipo " + maq : "") : "Resultados para «" + q + "»";
      resEl.innerHTML = html;
    }
    function fila(nombre, c, ut, mq) {
      const txt = "Hola Tracto Diesel, quiero cotizar: " + nombre + (mq ? " para " + mq : "") + ".";
      return `<article class="res"><img src="${D.IMG + c.img}" alt="" loading="lazy"><div><span class="c">${esc(c.nombre)}</span><h3>${resaltar(nombre, ut)}</h3><p>${mq ? "Para equipos " + esc(mq) + ". " : ""}${esc(c.desc)}</p><a class="btn rojo" href="${wa(txt)}" target="_blank" rel="noopener">Cotizar</a></div></article>`;
    }
    function destacada(t, msg, sub) {
      return `<article class="res destacada"><div><h3>${esc(t)}</h3>${sub ? `<p>${esc(sub)}</p>` : ""}</div><a class="btn rojo" href="${wa(msg)}" target="_blank" rel="noopener">Consultar por WhatsApp</a></article>`;
    }
    $("#form-busq").addEventListener("submit", e => { e.preventDefault(); const u = new URL(location); u.searchParams.set("q", inp.value.trim()); u.searchParams.delete("cat"); history.replaceState(null, "", u); pintar(); });
    let tm; inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(pintar, 180); });
    $$(".filtros button").forEach(b => b.addEventListener("click", () => { grupo = b.dataset.g; $$(".filtros button").forEach(x => x.setAttribute("aria-pressed", x === b)); pintar(); }));
    pintar();
  }

  // Formulario de cotización
  const fc = $("#cotiza");
  if (fc) fc.addEventListener("submit", e => {
    e.preventDefault();
    const err = $(".err", fc), falta = [];
    const val = id => $("#" + id).value.trim();
    if (!val("c-nombre")) falta.push("tu nombre");
    if (!val("c-pieza")) falta.push("el repuesto que buscas");
    if (falta.length) { err.textContent = "Falta " + falta.join(" y ") + "."; err.style.display = "block"; return; }
    err.style.display = "none";
    const l = ["Hola Tracto Diesel, quiero cotizar:", "Repuesto o código: " + val("c-pieza")];
    if (val("c-maquina")) l.push("Equipo: " + val("c-maquina"));
    if (val("c-cant")) l.push("Cantidad: " + val("c-cant"));
    l.push("Sucursal: " + val("c-suc"), "Nombre: " + val("c-nombre"));
    if (val("c-ciudad")) l.push("Ciudad: " + val("c-ciudad"));
    if (val("c-nota")) l.push("Nota: " + val("c-nota"));
    window.open(wa(l.join("\n")), "_blank", "noopener");
    $(".ok", fc).style.display = "block";
  });
}
