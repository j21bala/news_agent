let reportes = [];
let noticiaCount = 0;

window.onload = function () {
  const saved = localStorage.getItem('gemini_key');
  if (saved) document.getElementById('apiKey').value = saved;
  const savedGroq = localStorage.getItem('groq_key');
  if (savedGroq) document.getElementById('apiKeyGroq').value = savedGroq;
  const savedTavily = localStorage.getItem('tavily_key');
  if (savedTavily) document.getElementById('apiKeyTavily').value = savedTavily;
  const prov = localStorage.getItem('proveedor') || 'gemini';
  document.getElementById('proveedor').value = prov;
  cambiarProveedor();
  actualizarKeyStatus();
  agregarNoticia();
};

function cambiarProveedor() {
  const prov = document.getElementById('proveedor').value;
  localStorage.setItem('proveedor', prov);
  document.getElementById('bloque-gemini').style.display = prov === 'gemini' ? 'block' : 'none';
  document.getElementById('bloque-groq').style.display = prov === 'groq' ? 'block' : 'none';
  actualizarKeyStatus();
}

function actualizarKeyStatus() {
  const prov = document.getElementById('proveedor').value;
  const key = prov === 'gemini'
    ? localStorage.getItem('gemini_key')
    : (localStorage.getItem('groq_key') && localStorage.getItem('tavily_key'));
  document.getElementById('keyStatus').textContent = key ? 'Key cargada ✓' : '';
}

function guardarKey() {
  const prov = document.getElementById('proveedor').value;
  if (prov === 'gemini') {
    const k = document.getElementById('apiKey').value.trim();
    if (!k) { alert('Pega tu API key primero.'); return; }
    localStorage.setItem('gemini_key', k);
  } else {
    const kGroq = document.getElementById('apiKeyGroq').value.trim();
    const kTavily = document.getElementById('apiKeyTavily').value.trim();
    if (!kGroq || !kTavily) { alert('Pega la API key de Groq y de Tavily.'); return; }
    localStorage.setItem('groq_key', kGroq);
    localStorage.setItem('tavily_key', kTavily);
  }
  document.getElementById('keyStatus').textContent = 'Key guardada ✓';
}

function agregarNoticia() {
  noticiaCount++;
  const id = noticiaCount;
  const container = document.getElementById('noticias-container');
  const div = document.createElement('div');
  div.className = 'noticia-item';
  div.id = `noticia-${id}`;
  div.innerHTML = `
    <div class="noticia-item-header">
      <span>Noticia ${id}</span>
      ${id > 1 ? `<button class="danger-btn" onclick="eliminarNoticia(${id})">✕ Quitar</button>` : ''}
    </div>
    <label>Link de la noticia</label>
    <input type="text" id="link-${id}" placeholder="https://...">
    <label>Texto completo de la noticia</label>
    <textarea id="articulo-${id}" placeholder="Pega aquí el contenido de la noticia..."></textarea>
  `;
  container.appendChild(div);
}

function eliminarNoticia(id) {
  const el = document.getElementById(`noticia-${id}`);
  if (el) el.remove();
}

async function analizarTodas() {
  const proveedor = document.getElementById('proveedor').value;
  let keys;
  if (proveedor === 'gemini') {
    keys = { gemini: document.getElementById('apiKey').value.trim() };
    if (!keys.gemini) { alert('Primero pega y guarda tu API key de Gemini.'); return; }
  } else {
    keys = {
      groq: document.getElementById('apiKeyGroq').value.trim(),
      tavily: document.getElementById('apiKeyTavily').value.trim()
    };
    if (!keys.groq || !keys.tavily) { alert('Primero pega y guarda tu API key de Groq y de Tavily.'); return; }
  }

  const items = document.querySelectorAll('.noticia-item');
  if (items.length === 0) { alert('Agrega al menos una noticia.'); return; }

  const noticias = [];
  let valido = true;
  items.forEach(item => {
    const id = item.id.replace('noticia-', '');
    const link = document.getElementById(`link-${id}`)?.value.trim() || '';
    const texto = document.getElementById(`articulo-${id}`)?.value.trim() || '';
    if (!texto) {
      document.getElementById(`articulo-${id}`).classList.add('error');
      valido = false;
    } else {
      document.getElementById(`articulo-${id}`).classList.remove('error');
    }
    noticias.push({ id, link, texto });
  });
  if (!valido) { alert('Pega el texto en todas las noticias.'); return; }

  document.getElementById('btnAnalizar').disabled = true;
  const statusEl = document.getElementById('status');
  reportes = [];

  for (let i = 0; i < noticias.length; i++) {
    const n = noticias[i];
    statusEl.textContent = `Analizando noticia ${i + 1} de ${noticias.length}...`;
    try {
      const result = await analizarNoticia(proveedor, keys, n.link, n.texto);
      result._link = n.link;
      reportes.push(result);
    } catch (e) {
      alert(`Error en noticia ${i + 1}: ${e.message}`);
      document.getElementById('btnAnalizar').disabled = false;
      statusEl.textContent = '';
      return;
    }
  }

  statusEl.textContent = '';
  document.getElementById('btnAnalizar').disabled = false;
  renderTodosReportes();
  document.getElementById('inputPanel').style.display = 'none';
  document.getElementById('report').style.display = 'block';
}

async function analizarNoticia(proveedor, keys, link, articulo) {
  if (proveedor === 'groq') return analizarNoticiaGroq(keys, link, articulo);
  return analizarNoticiaGemini(keys.gemini, link, articulo);
}

function construirPrompt(link, articulo, conBusqueda) {
  return `Eres un analista senior de riesgo SARLAFT que redacta informes para un comité de cumplimiento. ${conBusqueda ? 'Te doy el texto de una noticia. No te quedes solo con este texto: usa la búsqueda de Google para investigar más sobre este mismo hecho y las personas mencionadas (otros medios que lo cubrieron, cifras oficiales, estado del proceso judicial, comunicados de entidades, contexto histórico) y complementa el análisis con esa información adicional.' : 'A continuación tienes el texto de una noticia y resultados de una búsqueda web adicional sobre el mismo hecho. Complementa el análisis con esa información.'}

Reglas de redacción (aplican siempre, sin importar cuántas fuentes tengas):
- "titulo": usa EXACTAMENTE el titular de la noticia principal que te entrego (el del texto pegado), no inventes uno ni lo cambies por el de otra fuente que hayas consultado.
- "resumen": 5 a 7 frases que integren datos concretos y verificables de las distintas fuentes (cifras, fechas, montos, entidades, cargos, estado del proceso). Debe notarse que hay más de una fuente detrás del análisis, no un simple resumen del texto pegado. Resalta con doble asterisco SOLO 2 o 3 datos realmente importantes de todo el resumen (una cifra, una fecha o un cargo clave), así: **dato**. No resaltes frases completas ni todos los datos.
- "hechos_clave": 4 a 6 hechos DIFERENTES entre sí que NO repitan lo ya dicho en el resumen — deben sumar información nueva (antecedentes, cifras específicas, avance del proceso judicial, reacciones de entidades u organismos, contexto histórico, montos investigados, etc.). Resalta como máximo 1 dato por hecho con **doble asterisco**, solo si es realmente relevante.
- Sé preciso: si no encuentras un dato (cifra, fecha, cargo, etc.), no lo inventes; omítelo o dilo explícitamente en vez de rellenar.
- "fecha": la noticia SIEMPRE trae una fecha exacta (día, mes y año) de publicación — casi siempre estampada en el artículo o en la URL (revisa el link: muchas URLs de noticias incluyen año/mes/día en la ruta). Busca ese día exacto en el texto, en el link y en las fuentes adicionales antes de rendirte. Responde SIEMPRE en formato "DD de mes de AAAA" (ej. "14 de julio de 2024"). Solo si tras revisar el texto, el link y todas las fuentes no logras encontrar el día exacto, usa "mes de AAAA" como último recurso — nunca dejes el campo vacío ni escribas "No disponible".
- "personas": debes listar a TODOS los involucrados mencionados en la noticia, sin excepción — no solo el principal. Incluye funcionarios, particulares, empresarios, testigos, cómplices, cualquier persona natural nombrada. Para cada uno, investiga en internet su nombre completo, su rol y con qué o quiénes se relaciona (empresas, contratos, organizaciones, cargos públicos). Nunca omitas a alguien mencionado en la noticia por falta de datos: si hay poca información, inclúyelo igual con lo que encuentres.
- "estado_proceso" de cada persona: SIEMPRE debe ir, usando EXACTAMENTE una de estas palabras (la que más se ajuste a lo que dice la noticia o tus fuentes): "Investigado", "Detenido", "Condenado", "Prófugo", "Fallecido", "Asesinado". No inventes el dato: básate en lo que la noticia narra (investigan, capturan, condenan, etc.); si no está explícito en el texto pegado, búscalo en internet. Si de verdad no logras determinar ninguna de esas seis, usa "Investigado" por defecto — nunca lo dejes vacío.
- "analisis_riesgo" de cada persona: mínimo 3 frases que digan explícitamente: (1) por qué cargos, delitos o conductas específicas está siendo investigada/procesada esa persona (nombra el delito o la conducta, no solo "irregularidades"), (2) a qué organización, empresa, contrato o red está vinculada, y (3) por qué eso representa un riesgo SARLAFT concreto (lavado de activos, financiación de actividades ilícitas, testaferrato, etc.). No aceptes frases genéricas sin especificar cargos y vínculos.
- "justificacion_riesgo" de cada persona: 1 frase corta y concreta explicando en qué te basaste para asignar el nivel alto/medio/bajo (ej. "Alto por vínculo directo con contratación pública y proceso penal activo").
- "nombre" de cada persona: SIEMPRE su nombre completo (nombres y apellidos), nunca solo el primer nombre o un alias. Si la noticia no trae el nombre completo, investiga en internet para encontrarlo y complétalo; solo si tras buscar no lo encuentras en ninguna fuente, deja el nombre tal como aparece en la noticia.
- "rol_en_hechos" de cada persona: SIEMPRE debe contener el/los delito(s) o cargo(s) penales específicos que se le imputan o por los que está siendo investigada/procesada (ej. "Hurto calificado y agravado, concierto para delinquir" o "Estafa, falsedad en documento privado"). NUNCA describas aquí su rol, profesión, cargo público o qué hizo en términos generales — eso va en "cargo_o_actividad". Si la noticia no especifica el delito exacto, infiere el tipo penal más ajustado a la conducta narrada (ej. si desviaron fondos públicos, usa "peculado"; si recibieron dinero indebido, usa "cohecho" o "enriquecimiento ilícito", etc.); nunca dejes este campo vacío ni con una descripción de rol en vez de un delito.

Responde SOLO con un JSON válido, sin texto adicional, sin markdown fuera de los campos de texto.

Estructura:
{
  "titulo": "Titular exacto de la noticia principal",
  "medio": "Medio",
  "fecha": "Fecha exacta con día, ej. '14 de julio de 2024', o 'mes de AAAA' solo si es imposible hallar el día",
  "lugar": "Ciudad, departamento, país",
  "resumen": "Resumen de 5-7 frases con datos resaltados en **negrita**",
  "hechos_clave": ["hecho 1 con **datos** resaltados","hecho 2","hecho 3","hecho 4"],
  "personas": [
    {
      "nombre": "Nombre completo (alias si aplica)",
      "rol_en_hechos": "delito(s) o cargo(s) específicos que se le imputan o por los que está siendo investigado formalmente (nunca describas aquí su rol, cargo o profesión, solo el delito)",
      "cargo_o_actividad": "cargo o actividad",
      "analisis_riesgo": "cargos/delitos específicos + organización o red a la que está vinculada + riesgo SARLAFT concreto",
      "estado_proceso": "Investigado | Detenido | Condenado | Prófugo | Fallecido | Asesinado",
      "justificacion_riesgo": "1 frase explicando en qué te basaste para ese nivel",
      "nivel_riesgo_sugerido": "alto, medio o bajo"
    }
  ],
  "fuentes_consultadas": ["URL 1", "URL 2", "..."]
}
${conBusqueda ? 'En "fuentes_consultadas" incluye el link original que te doy más los links de las fuentes adicionales que hayas consultado en tu investigación.' : 'En "fuentes_consultadas" incluye únicamente el link original que te doy.'}

Noticia (link: ${link}):
"""${articulo}"""`;
}

function resaltar(texto) {
  if (!texto) return '';
  return String(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

function normalizarFecha(fechaIA, link, articulo) {
  const esInvalida = !fechaIA || /no disponible/i.test(fechaIA.trim());
  if (!esInvalida) return fechaIA.trim();

  // 1. Fecha en la URL, ej. .../2024/07/14/... o .../2024-07-14-...
  const linkMatch = (link || '').match(/(20\d{2})[\/-](\d{1,2})[\/-](\d{1,2})/);
  if (linkMatch) {
    const mi = parseInt(linkMatch[2], 10) - 1;
    if (mi >= 0 && mi < 12) return `${parseInt(linkMatch[3], 10)} de ${MESES[mi]} de ${linkMatch[1]}`;
  }

  // 2. Fecha explícita en el texto: "14 de julio de 2024"
  const textoMatch = (articulo || '').match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(20\d{2})\b/i);
  if (textoMatch) return `${textoMatch[1]} de ${textoMatch[2].toLowerCase()} de ${textoMatch[3]}`;

  // 3. Formato numérico: 14/07/2024 o 14-07-2024
  const numMatch = (articulo || '').match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})\b/);
  if (numMatch) {
    const mi = parseInt(numMatch[2], 10) - 1;
    if (mi >= 0 && mi < 12) return `${parseInt(numMatch[1], 10)} de ${MESES[mi]} de ${numMatch[3]}`;
  }

  // 4. Último recurso: al menos el año si aparece en el texto.
  const anioMatch = (articulo || '').match(/\b(20\d{2})\b/);
  if (anioMatch) return `Año ${anioMatch[1]}`;

  return (fechaIA || '').trim() || 'Fecha no identificada en la fuente';
}

async function analizarNoticiaGemini(apiKey, link, articulo) {
  const prompt = construirPrompt(link, articulo, true);

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }]
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error('API ' + response.status + ': ' + err.substring(0, 120));
  }

  const json = await response.json();
  const candidate = json.candidates[0];
  let text = (candidate.content.parts || [])
    .map(p => p.text || '')
    .join('')
    .trim();
  text = text.replace(/```json|```/g, '').trim();
  const data = JSON.parse(text);

  // Complementa fuentes_consultadas con los enlaces reales usados por la búsqueda (grounding),
  // por si el modelo no los listó todos en el JSON.
  const grounding = candidate.groundingMetadata?.groundingChunks || [];
  const fuentesGrounding = grounding.map(g => g.web?.uri).filter(Boolean);
  const todas = new Set([...(data.fuentes_consultadas || []), ...fuentesGrounding]);
  data.fuentes_consultadas = Array.from(todas);
  data.fecha = normalizarFecha(data.fecha, link, articulo);

  return data;
}

async function buscarTavily(apiKey, query) {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query: query,
      search_depth: 'basic',
      max_results: 5
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error('Tavily ' + response.status + ': ' + err.substring(0, 120));
  }

  const json = await response.json();
  return json.results || [];
}

async function analizarNoticiaGroq(keys, link, articulo) {
  // 1. Buscar fuentes adicionales sobre la misma noticia con Tavily.
  const query = (articulo.split(/\n|\. /)[0] || articulo).substring(0, 200);
  let resultadosBusqueda = [];
  try {
    resultadosBusqueda = await buscarTavily(keys.tavily, query);
  } catch (e) {
    // Si Tavily falla, seguimos solo con el texto original.
    resultadosBusqueda = [];
  }

  const fuentesTexto = resultadosBusqueda.length
    ? resultadosBusqueda.map((r, i) => `Fuente ${i + 1}: ${r.title}\nURL: ${r.url}\nContenido: ${(r.content || '').substring(0, 500)}`).join('\n\n')
    : 'No se encontraron fuentes adicionales.';

  const prompt = `${construirPrompt(link, articulo, false)}

Además del texto anterior, aquí tienes resultados de una búsqueda web sobre el mismo tema. Úsalos para complementar el resumen, los hechos clave y el análisis de riesgo, y agrega sus URLs a "fuentes_consultadas" junto con el link original:

${fuentesTexto}`;

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${keys.groq}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error('API ' + response.status + ': ' + err.substring(0, 120));
  }

  const json = await response.json();
  let text = json.choices[0].message.content.trim();
  text = text.replace(/```json|```/g, '').trim();
  const data = JSON.parse(text);

  // Complementa fuentes_consultadas con las URLs reales de Tavily, por si el modelo no las listó todas.
  const fuentesTavily = resultadosBusqueda.map(r => r.url).filter(Boolean);
  const todas = new Set([...(data.fuentes_consultadas || []), ...fuentesTavily]);
  data.fuentes_consultadas = Array.from(todas);
  data.fecha = normalizarFecha(data.fecha, link, articulo);

  return data;
}

function renderTodosReportes() {
  const cont = document.getElementById('reportes-container');
  cont.innerHTML = '';
  reportes.forEach((data, ri) => {
    const bloque = document.createElement('div');
    bloque.className = 'reporte-bloque';
    bloque.id = `reporte-${ri}`;
    bloque.innerHTML = buildReporteHTML(data, ri);
    cont.appendChild(bloque);
  });
}

const ICONOS = {
  calendario: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-2px;margin-right:2px;"><path d="M7 2v2H5a2 2 0 0 0-2 2v2h18V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7zM3 10v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V10H3z"/></svg>',
  lugar: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-2px;margin-right:2px;"><path d="M12 2C7.6 2 4 5.6 4 10c0 5.4 8 12 8 12s8-6.6 8-12c0-4.4-3.6-8-8-8zm0 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>',
  medio: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-2px;margin-right:2px;"><path d="M4 4h13a2 2 0 0 1 2 2v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4zm2 3v2h9V7H6zm0 4v2h9v-2H6zm0 4v2h6v-2H6z"/></svg>'
};

function buildReporteHTML(data, ri) {
  const personasHTML = (data.personas || []).map((p, pi) => buildPersonaHTML(p, ri, pi)).join('');
  return `
    <div class="cover">
      <h2>${data.titulo || '—'}</h2>
      <div class="meta">
        <span>${ICONOS.calendario} ${data.fecha || 'No disponible'}</span>
        <span>${ICONOS.lugar} ${data.lugar || 'No disponible'}</span>
        <span>${ICONOS.medio} ${data.medio || 'No disponible'}</span>
      </div>
      ${data._link ? `<div class="link-noticia">🔗 ${data._link}</div>` : ''}
    </div>
    <div class="resumen">
      <h3>Resumen general</h3>
      <p>${resaltar(data.resumen)}</p>
      <h3 style="margin-top:14px;">Hechos clave</h3>
      <ul>${(data.hechos_clave || []).map(h => `<li>${resaltar(h)}</li>`).join('')}</ul>
    </div>
    <div id="personas-${ri}">
      ${personasHTML}
    </div>
    <button class="add-persona-btn no-print" onclick="agregarPersona(${ri})">+ Agregar involucrado</button>
    ${buildFuentesHTML(data.fuentes_consultadas)}
  `;
}

function buildFuentesHTML(fuentes) {
  if (!fuentes || fuentes.length === 0) return '';
  const items = fuentes.map(f => `<li><a href="${f}" target="_blank" rel="noopener">${f}</a></li>`).join('');
  return `
    <div class="resumen fuentes-consultadas">
      <h3>Fuentes consultadas</h3>
      <ul>${items}</ul>
    </div>
  `;
}

function claseEstado(estado) {
  const e = String(estado || '').toLowerCase();
  if (e.includes('detenid')) return 'e-detenido';
  if (e.includes('conden')) return 'e-condenado';
  if (e.includes('prófug') || e.includes('profug')) return 'e-profugo';
  if (e.includes('fallec')) return 'e-fallecido';
  if (e.includes('asesin')) return 'e-asesinado';
  return 'e-investigado';
}

function filaTablaHTML(tipo, num, bcs, fid, prodbcs, prodfid, estado) {
  const tipoVal = tipo || '<span class="desconocido">Desconocido</span>';
  const numVal = num || '<span class="desconocido">Desconocido</span>';
  const bcsVal = bcs ? '<span class="tag-si">✓ Sí</span>' : '<span class="tag-no">No</span>';
  const fidVal = fid ? '<span class="tag-si">✓ Sí</span>' : '<span class="tag-no">No</span>';
  const estadoTxt = estado || 'Investigado';
  return `
    <tr>
      <td>${tipoVal}</td>
      <td>${numVal}</td>
      <td>${bcsVal}</td>
      <td>${prodbcs || '<span class="desconocido">—</span>'}</td>
      <td>${fidVal}</td>
      <td>${prodfid || '<span class="desconocido">—</span>'}</td>
      <td><span class="badge-estado ${claseEstado(estadoTxt)}">${estadoTxt}</span></td>
    </tr>
  `;
}

function buildPersonaHTML(p, ri, pi) {
  const nivelRaw = String(p.nivel_riesgo_sugerido || 'medio').toLowerCase().trim();
  const badgeClass = nivelRaw === 'alto' ? 'b-alto' : (nivelRaw === 'bajo' ? 'b-bajo' : 'b-medio');
  const nivel = nivelRaw.toUpperCase();
  const estadoInicial = (p.estado_proceso || 'Investigado').replace(/"/g, '&quot;');
  return `
    <div class="persona-card" id="persona-${ri}-${pi}" data-estado="${estadoInicial}">
      <div class="persona-actions no-print">
        <button class="danger-btn" onclick="eliminarPersona(${ri}, ${pi})">✕ Quitar</button>
      </div>
      <div class="p-head">
        <div class="avatar">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="8" r="4" fill="#fff" opacity=".9"/>
            <path d="M4 20c0-4 3.5-6 8-6s8 2 8 6" fill="#fff" opacity=".9"/>
          </svg>
        </div>
        <div class="info">
          <div class="nombre" id="nombre-display-${ri}-${pi}">${p.nombre || 'Sin identificar'}</div>
          <div class="cargo">${p.cargo_o_actividad || ''}</div>
        </div>
        <span class="badge ${badgeClass}">${nivel}</span>
      </div>
      <div class="p-body">
        <div class="line"><strong>Hechos:</strong> ${resaltar(p.rol_en_hechos)}</div>
        <div class="line"><strong>Análisis de riesgo:</strong> ${resaltar(p.analisis_riesgo)}</div>
        <div class="line justificacion"><strong>¿Por qué este nivel?</strong> ${resaltar(p.justificacion_riesgo) || 'No especificado'}</div>
      </div>

      <div class="tabla-datos" id="tabla-${ri}-${pi}">
        <table>
          <thead>
            <tr>
              <th>Tipo ID</th>
              <th>Número ID</th>
              <th>Cliente BCS</th>
              <th>Productos BCS</th>
              <th>Cliente Fiduciaria</th>
              <th>Productos Fiduciaria</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody id="tabla-body-${ri}-${pi}">${filaTablaHTML('', '', false, false, '', '', p.estado_proceso)}</tbody>
        </table>
      </div>

      <div class="recomendacion-box" id="recom-display-${ri}-${pi}" style="display:none;"></div>

      <div class="edit-fields no-print">
        <div class="grid-2">
          <div>
            <label>Tipo de identificación *</label>
            <select id="tipo-${ri}-${pi}" onchange="actualizarTabla(${ri},${pi})">
              <option value="">-- Seleccionar --</option>
              <option value="Desconocido">Desconocido</option>
              <option value="CC">Cédula de Ciudadanía</option>
              <option value="CE">Cédula de Extranjería</option>
              <option value="NIT">NIT</option>
              <option value="Pasaporte">Pasaporte</option>
              <option value="TI">Tarjeta de Identidad</option>
            </select>
          </div>
          <div>
            <label>Número de identificación *</label>
            <input type="text" id="num-${ri}-${pi}" placeholder="Ej. 1000123456 o Desconocido" oninput="actualizarTabla(${ri},${pi})">
          </div>
        </div>
        <div class="check-row">
          <label><input type="checkbox" id="bcs-${ri}-${pi}" onchange="actualizarTabla(${ri},${pi})"> Cliente BCS</label>
          <label><input type="checkbox" id="fid-${ri}-${pi}" onchange="actualizarTabla(${ri},${pi})"> Cliente Fiduciaria</label>
        </div>
        <div class="grid-2">
          <div>
            <label>Productos BCS</label>
            <input type="text" id="prodbcs-${ri}-${pi}" placeholder="Ej. Cuenta corriente..." oninput="actualizarTabla(${ri},${pi})">
          </div>
          <div>
            <label>Productos Fiduciaria</label>
            <input type="text" id="prodfid-${ri}-${pi}" placeholder="Ej. Fideicomiso..." oninput="actualizarTabla(${ri},${pi})">
          </div>
        </div>
        <div style="margin-top:10px;">
          <label>Editar nombre del involucrado</label>
          <input type="text" id="nombre-edit-${ri}-${pi}" value="${p.nombre || ''}" oninput="document.getElementById('nombre-display-${ri}-${pi}').textContent=this.value" placeholder="Nombre completo">
        </div>
        <div style="margin-top:10px;">
          <label>Recomendación del analista</label>
          <textarea id="recom-${ri}-${pi}" oninput="actualizarRecomendacion(${ri},${pi})" placeholder="Ej. Se recomienda reportar a la UIAF y mantener monitoreo reforzado..."></textarea>
        </div>
      </div>
    </div>
  `;
}

function actualizarTabla(ri, pi) {
  const tipo = document.getElementById(`tipo-${ri}-${pi}`)?.value || '';
  const num = document.getElementById(`num-${ri}-${pi}`)?.value || '';
  const bcs = document.getElementById(`bcs-${ri}-${pi}`)?.checked || false;
  const fid = document.getElementById(`fid-${ri}-${pi}`)?.checked || false;
  const prodbcs = document.getElementById(`prodbcs-${ri}-${pi}`)?.value || '';
  const prodfid = document.getElementById(`prodfid-${ri}-${pi}`)?.value || '';

  const tipoEl = document.getElementById(`tipo-${ri}-${pi}`);
  const numEl = document.getElementById(`num-${ri}-${pi}`);
  tipoEl?.classList.remove('error');
  numEl?.classList.remove('error');

  const tbody = document.getElementById(`tabla-body-${ri}-${pi}`);
  const card = document.getElementById(`persona-${ri}-${pi}`);
  if (!tbody || !card) return;

  tbody.innerHTML = filaTablaHTML(tipo, num, bcs, fid, prodbcs, prodfid, card.dataset.estado);
}

function actualizarRecomendacion(ri, pi) {
  const texto = document.getElementById(`recom-${ri}-${pi}`)?.value.trim() || '';
  const disp = document.getElementById(`recom-display-${ri}-${pi}`);
  if (!disp) return;
  if (!texto) {
    disp.style.display = 'none';
    disp.innerHTML = '';
    return;
  }
  disp.innerHTML = `<strong>Recomendación del analista:</strong> ${texto}`;
  disp.style.display = 'block';
}

function validarCamposObligatorios() {
  let ok = true;
  const cards = document.querySelectorAll('.persona-card');
  cards.forEach(card => {
    const id = card.id.replace('persona-', '');
    const [ri, pi] = id.split('-');
    const tipoEl = document.getElementById(`tipo-${ri}-${pi}`);
    const numEl = document.getElementById(`num-${ri}-${pi}`);
    if (tipoEl && !tipoEl.value) { tipoEl.classList.add('error'); ok = false; }
    if (numEl && !numEl.value.trim()) { numEl.classList.add('error'); ok = false; }
  });
  return ok;
}

function agregarPersona(ri) {
  const personaVacia = {
    nombre: 'Nuevo involucrado',
    rol_en_hechos: '',
    cargo_o_actividad: '',
    analisis_riesgo: '',
    estado_proceso: 'Investigado',
    justificacion_riesgo: '',
    nivel_riesgo_sugerido: 'medio'
  };
  if (!reportes[ri].personas) reportes[ri].personas = [];
  const pi = reportes[ri].personas.length;
  reportes[ri].personas.push(personaVacia);

  const cont = document.getElementById(`personas-${ri}`);
  const div = document.createElement('div');
  div.innerHTML = buildPersonaHTML(personaVacia, ri, pi);
  cont.appendChild(div.firstElementChild);
}

function eliminarPersona(ri, pi) {
  const el = document.getElementById(`persona-${ri}-${pi}`);
  if (el) el.remove();
}

function volver() {
  document.getElementById('inputPanel').style.display = 'block';
  document.getElementById('report').style.display = 'none';
}

function exportarExcel() {
  if (!validarCamposObligatorios()) {
    alert("Completa el Tipo y Número de identificación.");
    return;
  }

  const hoy = new Date().toLocaleDateString('es-CO');
  const filas = [];

  reportes.forEach((data, ri) => {
    (data.personas || []).forEach((p, pi) => {
      const tipo = document.getElementById(`tipo-${ri}-${pi}`)?.value || '';
      const num = document.getElementById(`num-${ri}-${pi}`)?.value || '';
      const bcs = document.getElementById(`bcs-${ri}-${pi}`)?.checked ? 'Sí' : 'No';
      const fid = document.getElementById(`fid-${ri}-${pi}`)?.checked ? 'Sí' : 'No';
      const prodbcs = document.getElementById(`prodbcs-${ri}-${pi}`)?.value || '';
      const prodfid = document.getElementById(`prodfid-${ri}-${pi}`)?.value || '';
      const nombre = document.getElementById(`nombre-edit-${ri}-${pi}`)?.value || p.nombre || '';

      filas.push({
        'Fecha Ingreso': hoy,
        'Originador': data.medio || '',
        'Enlace': data._link || (data.fuentes_consultadas || [])[0] || '',
        'Titular': data.titulo || '',
        'Personas involucradas': nombre,
        'Tipo de Documento': tipo,
        'N° Documento': num,
        'Cliente de BCS': bcs,
        'Producto en BCS': prodbcs,
        'Cliente de FIDU': fid,
        'Producto en FIDU': prodfid,
        'Muestra fuente y/u  observación': '',
        'Estado': p.estado_proceso || '',
        'Fecha Respuesta': hoy,
        'Tipo delito / Aparición en noticia': p.rol_en_hechos || ''
      });
    });
  });

  if (filas.length === 0) {
    alert('No hay involucrados para exportar.');
    return;
  }

  const ws = XLSX.utils.json_to_sheet(filas);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SARLAFT');
  XLSX.writeFile(wb, `Informes_SARLAFT_${hoy.replace(/\//g, '-')}.xlsx`);
}

function exportarPDF(){

    if(!validarCamposObligatorios()){
        alert("Completa el Tipo y Número de identificación.");
        return;
    }

    const reporte = document.getElementById("report");
    const btn = document.getElementById("btnExportar");
    const tituloOriginal = document.title;

    // El nombre que el usuario ponga aquí es el que el navegador sugiere
    // por defecto al guardar el PDF ("Guardar como PDF" en el diálogo de impresión).
    const nombreArchivo = (reportes[0]?.titulo || "Informe_SARLAFT").replace(/[^\w]/g, "_");
    document.title = nombreArchivo;

    reporte.classList.add("pdf-export");

    const limpiar = () => {
        reporte.classList.remove("pdf-export");
        document.title = tituloOriginal;
        window.removeEventListener("afterprint", limpiar);
    };
    window.addEventListener("afterprint", limpiar);

    // Genera el PDF con el motor de impresión nativo del navegador:
    // texto real y seleccionable, mismo diseño que ves en pantalla.
    window.print();

    // Respaldo por si el navegador no dispara "afterprint" (algunos móviles).
    setTimeout(limpiar, 1500);
}