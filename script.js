let reportes = [];
let noticiaCount = 0;

window.onload = function () {
  const saved = localStorage.getItem('gemini_key');
  if (saved) {
    document.getElementById('apiKey').value = saved;
    document.getElementById('keyStatus').textContent = 'Key cargada ✓';
  }
  agregarNoticia();
};

function guardarKey() {
  const k = document.getElementById('apiKey').value.trim();
  if (!k) { alert('Pega tu API key primero.'); return; }
  localStorage.setItem('gemini_key', k);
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
  const apiKey = document.getElementById('apiKey').value.trim();
  if (!apiKey) { alert('Primero pega y guarda tu API key de Gemini.'); return; }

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
      const result = await analizarNoticia(apiKey, n.link, n.texto);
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

async function analizarNoticia(apiKey, link, articulo) {
  const prompt = `Eres un analista de riesgo SARLAFT. Analiza la siguiente noticia y responde SOLO con un JSON válido, sin texto adicional, sin markdown.

Estructura:
{
  "titulo": "Título",
  "medio": "Medio",
  "fecha": "Fecha",
  "lugar": "Ciudad, departamento, país",
  "resumen": "Resumen de 3-4 frases",
  "hechos_clave": ["hecho 1","hecho 2","hecho 3"],
  "personas": [
    {
      "nombre": "Nombre completo (alias si aplica)",
      "rol_en_hechos": "qué hizo / qué le imputan",
      "cargo_o_actividad": "cargo o actividad",
      "analisis_riesgo": "análisis corto de 2-3 frases",
      "nivel_riesgo_sugerido": "alto, medio o bajo"
    }
  ]
}

Noticia (link: ${link}):
"""${articulo}"""`;

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error('API ' + response.status + ': ' + err.substring(0, 120));
  }

  const json = await response.json();
  let text = json.candidates[0].content.parts[0].text.trim();
  text = text.replace(/```json|```/g, '').trim();
  return JSON.parse(text);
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

function exportarPDF() {
  if (!validarCamposObligatorios()) {
    alert('Completa el Tipo y Número de identificación de todos los involucrados antes de exportar.');
    return;
  }

  const btn = document.querySelector('.gold');
  btn.textContent = '⏳ Generando PDF...';
  btn.disabled = true;

  const element = document.getElementById('report');

  html2pdf().set({
    margin: [8, 8, 8, 8],
    filename: (reportes[0]?.titulo || 'informe_sarlaft').substring(0, 40).replace(/[^a-zA-Z0-9]/g, '_') + '.pdf',
    image: { type: 'jpeg', quality: 0.97 },
    html2canvas: { scale: 2, useCORS: true, letterRendering: true, logging: false },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  }).from(element).save().then(() => {
    btn.textContent = '📄 Generar PDF';
    btn.disabled = false;
  }).catch(err => {
    console.error(err);
    alert('Error generando el PDF.');
    btn.textContent = '📄 Generar PDF';
    btn.disabled = false;
  });
}