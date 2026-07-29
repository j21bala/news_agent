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
  return `Eres un analista de riesgo SARLAFT. ${conBusqueda ? 'Te doy el texto de una noticia. No te quedes solo con este texto: usa la búsqueda de Google para investigar más sobre este mismo hecho y las personas mencionadas (otros medios que lo cubrieron, notas de seguimiento, procesos judiciales, etc.) y complementa el análisis con esa información adicional.' : 'Analiza la siguiente noticia.'}

Responde SOLO con un JSON válido, sin texto adicional, sin markdown.

Estructura:
{
  "titulo": "Título",
  "medio": "Medio",
  "fecha": "Fecha",
  "lugar": "Ciudad, departamento, país",
  "resumen": "Resumen de 3-4 frases${conBusqueda ? ', incorporando lo relevante encontrado en otras fuentes' : ''}",
  "hechos_clave": ["hecho 1","hecho 2","hecho 3"],
  "personas": [
    {
      "nombre": "Nombre completo (alias si aplica)",
      "rol_en_hechos": "qué hizo / qué le imputan",
      "cargo_o_actividad": "cargo o actividad",
      "analisis_riesgo": "análisis corto de 2-3 frases",
      "nivel_riesgo_sugerido": "alto, medio o bajo"
    }
  ],
  "fuentes_consultadas": ["URL 1", "URL 2", "..."]
}
${conBusqueda ? 'En "fuentes_consultadas" incluye el link original que te doy más los links de las fuentes adicionales que hayas consultado en tu investigación.' : 'En "fuentes_consultadas" incluye únicamente el link original que te doy.'}

Noticia (link: ${link}):
"""${articulo}"""`;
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

function buildReporteHTML(data, ri) {
  const personasHTML = (data.personas || []).map((p, pi) => buildPersonaHTML(p, ri, pi)).join('');
  return `
    <div class="cover">
      <h2>${data.titulo || '—'}</h2>
      <div class="meta">
        <span>📅 ${data.fecha || '—'}</span>
        <span>📍 ${data.lugar || '—'}</span>
        <span>📰 ${data.medio || '—'}</span>
      </div>
      ${data._link ? `<div class="link-noticia">🔗 ${data._link}</div>` : ''}
    </div>
    <div class="resumen">
      <h3>Resumen general</h3>
      <p>${data.resumen || ''}</p>
      <h3 style="margin-top:14px;">Hechos clave</h3>
      <ul>${(data.hechos_clave || []).map(h => `<li>${h}</li>`).join('')}</ul>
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

function buildPersonaHTML(p, ri, pi) {
  const badgeClass = p.nivel_riesgo_sugerido === 'alto' ? 'b-alto' : (p.nivel_riesgo_sugerido === 'medio' ? 'b-medio' : 'b-bajo');
  const nivel = (p.nivel_riesgo_sugerido || 'medio').toUpperCase();
  return `
    <div class="persona-card" id="persona-${ri}-${pi}">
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
        <div class="line"><strong>Hechos:</strong> ${p.rol_en_hechos || ''}</div>
        <div class="line"><strong>Análisis de riesgo:</strong> ${p.analisis_riesgo || ''}</div>
      </div>

      <div class="tabla-datos" id="tabla-${ri}-${pi}" style="display:none;">
        <table>
          <thead>
            <tr>
              <th>Tipo ID</th>
              <th>Número ID</th>
              <th>Cliente BCS</th>
              <th>Productos BCS</th>
              <th>Cliente Fiduciaria</th>
              <th>Productos Fiduciaria</th>
            </tr>
          </thead>
          <tbody id="tabla-body-${ri}-${pi}"></tbody>
        </table>
      </div>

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

  const tablaDiv = document.getElementById(`tabla-${ri}-${pi}`);
  const tbody = document.getElementById(`tabla-body-${ri}-${pi}`);
  if (!tablaDiv || !tbody) return;

  const tipoVal = tipo || '<span class="desconocido">Desconocido</span>';
  const numVal = num || '<span class="desconocido">Desconocido</span>';
  const bcsVal = bcs ? '<span class="tag-si">✓ Sí</span>' : '<span class="tag-no">No</span>';
  const fidVal = fid ? '<span class="tag-si">✓ Sí</span>' : '<span class="tag-no">No</span>';

  tbody.innerHTML = `
    <tr>
      <td>${tipoVal}</td>
      <td>${numVal}</td>
      <td>${bcsVal}</td>
      <td>${prodbcs || '<span class="desconocido">—</span>'}</td>
      <td>${fidVal}</td>
      <td>${prodfid || '<span class="desconocido">—</span>'}</td>
    </tr>
  `;
  tablaDiv.style.display = 'block';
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