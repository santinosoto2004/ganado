document.addEventListener("DOMContentLoaded", () => {

  const btnCargarDicose  = document.getElementById("btnCargarDicose");
  const btnLimpiarDicose = document.getElementById("btnLimpiarDicose");
  const btnComparar      = document.getElementById("btnComparar");
  const btnReset         = document.getElementById("btnReset");
  const buscador         = document.getElementById("buscador");
  const filtroTipo       = document.getElementById("filtroTipo");
  const cuerpo           = document.getElementById("cuerpoTabla");
  const filaVacia        = document.getElementById("filaVacia");
  const divAlertas       = document.getElementById("alertas");

  // Datos del DICOSE: [{ num, sexo, edad, errores }]
  let dicoseData = [];
  // Números del lector que no estaban en DICOSE
  let soloLector = [];

  // ── PASO 1: Cargar DICOSE → llena la tabla ──────────────────
  btnCargarDicose.addEventListener("click", () => {
    const texto = document.getElementById("txtDicose").value.trim();
    if (!texto) { mostrarAlerta("advertencia", "⚠️ Pegá los datos del DICOSE primero."); return; }

    // Dispositivos: números de 7-8 dígitos únicos en orden de aparición
    const vistos = new Set();
    const dispositivosOrdenados = [];
    for (const m of texto.matchAll(/\b(\d{7,8})\b/g)) {
      if (!vistos.has(m[1])) { vistos.add(m[1]); dispositivosOrdenados.push(m[1]); }
    }
    if (dispositivosOrdenados.length === 0) {
      mostrarAlerta("advertencia", "⚠️ No se encontraron números de dispositivo."); return;
    }

    // Sexos en orden de aparición
    const sexos = [];
    for (const m of texto.matchAll(/\b(Hembra|Macho)\b/g)) sexos.push(m[1]);

    // Edades: número de 2-3 dígitos seguido de 170930665
    const edades = [];
    for (const m of texto.matchAll(/\b(\d{2,3})\s+170930665\b/g)) edades.push(m[1]);

    // Errores: Si/No después de la palabra "Errores"
    const errores = [];
    const idxErr = texto.indexOf("Errores");
    if (idxErr !== -1) {
      for (const m of texto.slice(idxErr).matchAll(/\b(Si|No)\b/g)) errores.push(m[1]);
    }

    // Armar array y ordenar ascendente
    dicoseData = dispositivosOrdenados.map((num, i) => ({
      num,
      sexo:    sexos[i]   || "—",
      edad:    edades[i]  || "—",
      errores: errores[i] || "—",
    })).sort((a, b) => Number(a.num) - Number(b.num));

    soloLector = []; // resetear lector al recargar DICOSE

    dibujarTabla(null);

    document.getElementById("contDicose").textContent    = dicoseData.length;
    document.getElementById("statsDicose").classList.remove("oculto");
    document.getElementById("statDicose").textContent    = dicoseData.length;
    document.getElementById("badgeTotal").textContent    = dicoseData.length + " animales en DICOSE";
    document.getElementById("statLector").textContent    = "—";
    document.getElementById("statCoinciden").textContent = "—";
    document.getElementById("statAjenas").textContent    = "—";
    actualizarConteo();
    divAlertas.innerHTML = "";
    mostrarAlerta("exito", `✔️ ${dicoseData.length} animales cargados. Ahora pegá el .txt del lector y comparás.`);
  });

  // ── PASO 2: Comparar lector ──────────────────────────────────
  // - Extrae números del .txt
  // - Los que YA están en DICOSE → verde "Se repite"
  // - Los que NO están en DICOSE → se AGREGAN a la tabla en rojo "Solo en lector"
  // - Los del DICOSE que NO están en el lector → rojo "Solo en DICOSE"
  btnComparar.addEventListener("click", () => {
    const textoLector = document.getElementById("txtLector").value.trim();
    if (dicoseData.length === 0) { mostrarAlerta("advertencia", "⚠️ Primero cargá los datos del DICOSE."); return; }
    if (!textoLector)            { mostrarAlerta("advertencia", "⚠️ Pegá el contenido del .txt del lector."); return; }

    // Extraer números del lector (últimos 8 dígitos del código A... entre pipes)
    const leidasSet = new Set();
    for (const m of textoLector.matchAll(/\|[A-Z](\d+)\|/g)) {
      if (m[1].length >= 8) leidasSet.add(m[1].slice(-8));
    }
    if (leidasSet.size === 0) {
      mostrarAlerta("advertencia", "⚠️ No se encontraron caravanas en el .txt."); return;
    }

    // Números del DICOSE como Set para búsqueda rápida
    const dicoseSet = new Set(dicoseData.map(d => d.num));

    // Números que están en el lector pero NO en el DICOSE → agregar a tabla
    soloLector = [...leidasSet].filter(n => !dicoseSet.has(n)).sort((a,b) => Number(a)-Number(b));

    // Redibujar con colores + agregar los del lector que faltan
    dibujarTabla(leidasSet);
    aplicarFiltros();

    // Stats
    const seRepiten = dicoseData.filter(d => leidasSet.has(d.num)).length;
    const soloDic   = dicoseData.filter(d => !leidasSet.has(d.num)).length;
    const totalTabla = dicoseData.length + soloLector.length;

    document.getElementById("statLector").textContent    = leidasSet.size;
    document.getElementById("statCoinciden").textContent = seRepiten;
    document.getElementById("statAjenas").textContent    = soloDic + soloLector.length;
    document.getElementById("badgeTotal").textContent    = totalTabla + " animales en tabla";
    actualizarConteo();

    divAlertas.innerHTML = "";
    mostrarAlerta("info",
      `📋 DICOSE: <strong>${dicoseData.length}</strong> | Lector: <strong>${leidasSet.size}</strong> | Total en tabla: <strong>${totalTabla}</strong>`
    );
    if (seRepiten > 0)
      mostrarAlerta("exito", `✔️ <strong>${seRepiten}</strong> se repiten en ambos (verde).`);
    if (soloDic > 0)
      mostrarAlerta("error", `❌ <strong>${soloDic}</strong> solo están en DICOSE, no en el lector (rojo).`);
    if (soloLector.length > 0)
      mostrarAlerta("error", `❌ <strong>${soloLector.length}</strong> solo están en el lector, no en DICOSE (rojo).`);
    if (soloDic === 0 && soloLector.length === 0)
      mostrarAlerta("exito", "🎉 ¡Todos los animales coinciden entre DICOSE y lector!");
  });

  // ── dibujarTabla ─────────────────────────────────────────────
  // leidasSet = null  → solo DICOSE en gris
  // leidasSet = Set   → DICOSE coloreado + agrega los solo-lector en rojo
  function dibujarTabla(leidasSet) {
    cuerpo.querySelectorAll("tr:not(#filaVacia)").forEach(f => f.remove());

    // 1. Filas del DICOSE
    dicoseData.forEach(({ num, sexo, edad, errores }) => {
      let tipo = "sincomparar", clase = "", badge = "";

      if (leidasSet === null) {
        badge = '<span class="badge badge-gris">⏳ Sin comparar</span>';
      } else if (leidasSet.has(num)) {
        clase = "fila-propia"; tipo = "repite";
        badge = '<span class="badge badge-verde">✔️ Se repite</span>';
      } else {
        clase = "fila-ajena"; tipo = "norepite";
        badge = '<span class="badge badge-rojo">❌ Solo en DICOSE</span>';
      }

      const fila = crearFila(num, sexo, edad, errores, clase, tipo, badge);
      cuerpo.insertBefore(fila, filaVacia);
    });

    // 2. Filas del lector que NO estaban en DICOSE (solo cuando ya comparamos)
    if (leidasSet !== null) {
      soloLector.forEach(num => {
        const badge = '<span class="badge badge-rojo">❌ Solo en lector</span>';
        const fila  = crearFila(num, "—", "—", "—", "fila-ajena", "norepite", badge);
        cuerpo.insertBefore(fila, filaVacia);
      });
    }

    filaVacia.style.display = "none";
  }

  function crearFila(num, sexo, edad, errores, clase, tipo, badge) {
    const fila = document.createElement("tr");
    if (clase) fila.classList.add(clase);
    fila.dataset.tipo     = tipo;
    fila.dataset.caravana = num;
    fila.innerHTML = `
      <td class="td-caravana">${num}</td>
      <td>${sexo}</td>
      <td>${edad}</td>
      <td>${errores === "Si"
            ? '<span class="badge badge-amber">⚠️ Sí</span>'
            : errores === "No"
              ? '<span class="badge badge-gris-sm">No</span>'
              : "—"}</td>
      <td>${badge}</td>
    `;
    return fila;
  }

  // ── Filtros ──────────────────────────────────────────────────
  buscador.addEventListener("input", aplicarFiltros);
  filtroTipo.addEventListener("change", aplicarFiltros);

  function aplicarFiltros() {
    const texto = buscador.value.toLowerCase();
    const tipo  = filtroTipo.value;
    cuerpo.querySelectorAll("tr:not(#filaVacia)").forEach(fila => {
      const car = fila.dataset.caravana?.toLowerCase() || "";
      const ok  = car.includes(texto) && (tipo === "" || fila.dataset.tipo === tipo);
      fila.classList.toggle("fila-oculta", !ok);
    });
    actualizarConteo();
  }

  function actualizarConteo() {
    const v = cuerpo.querySelectorAll("tr:not(.fila-oculta):not(#filaVacia)").length;
    document.getElementById("footerConteo").textContent =
      v > 0 ? `Mostrando ${v} animales` : "Sin resultados";
  }

  // ── Limpiar DICOSE ───────────────────────────────────────────
  btnLimpiarDicose.addEventListener("click", () => {
    document.getElementById("txtDicose").value = "";
    dicoseData = []; soloLector = [];
    document.getElementById("statsDicose").classList.add("oculto");
    document.getElementById("statDicose").textContent = "—";
    document.getElementById("badgeTotal").textContent = "— animales en DICOSE";
    divAlertas.innerHTML = "";
    cuerpo.querySelectorAll("tr:not(#filaVacia)").forEach(f => f.remove());
    filaVacia.style.display = "";
    document.getElementById("footerConteo").textContent = "Sin datos aún";
  });

  // ── Reset total ──────────────────────────────────────────────
  btnReset.addEventListener("click", () => {
    document.getElementById("txtLector").value = "";
    document.getElementById("txtDicose").value = "";
    dicoseData = []; soloLector = [];
    document.getElementById("statsDicose").classList.add("oculto");
    ["statDicose","statLector","statCoinciden","statAjenas"].forEach(id => {
      document.getElementById(id).textContent = "—";
    });
    document.getElementById("badgeTotal").textContent = "— animales en DICOSE";
    divAlertas.innerHTML = "";
    cuerpo.querySelectorAll("tr:not(#filaVacia)").forEach(f => f.remove());
    filaVacia.style.display = "";
    document.getElementById("footerConteo").textContent = "Sin datos aún";
    buscador.value = ""; filtroTipo.value = "";
  });

  function mostrarAlerta(tipo, html) {
    const d = document.createElement("div");
    d.className = `alerta alerta-${tipo}`;
    d.innerHTML = html;
    divAlertas.appendChild(d);
  }
});