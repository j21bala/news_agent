let data = null;

window.onload = function() {
  const saved = localStorage.getItem('gemini_key');
  if (saved) {
    document.getElementById('apiKey').value = saved;
    document.getElementById('keyStatus').textContent = 'Key cargada ✓';
  }
};

function guardarKey() {
  const k = document.getElementById('apiKey').value.trim();
  if (!k) { alert('⚠️ Pega tu API key primero.'); return; }
  localStorage.setItem('gemini_key', k);
  document.getElementById('keyStatus').textContent = 'Key guardada ✓';
}

function obtenerDatosPersona(i) {
  return {
    tipo: document.getElementById(`tipo-${i}`)?.value || 'Desconocido',
    num: document.getElementById(`num-${i}`)?.value || 'No registrado',
    bcs: document.getElementById(`bcs-${i}`)?.checked || false,
    fid: document.getElementById(`fid-${i}`)?.checked || false,
    prodbcs: document.getElementById(`prodbcs-${i}`)?.value || '',
    prodfid: document.getElementById(`prodfid-${i}`)?.value || ''
  };
}

async function analizar() {
  const apiKey = document.getElementById('apiKey').value.trim();
  if (!apiKey) { 
    alert('⚠️ Primero pega y guarda tu API key de Gemini arriba.'); 
    return; 
  }
  
  const link = document.getElementById('link').value;
  const articulo = document.getElementById('articulo').value.trim();
  if (!articulo) { 
    alert('⚠️ Pega el texto de la noticia primero.'); 
    return; 
  }
  
  const btn = document.getElementById('btnAnalizar');
  const status = document.getElementById('status');
  
  btn.disabled = true;
  status.textContent = '⏳ Analizando con IA...';
  status.style.color = '#1b7a72';

  const prompt = `Eres un analista de riesgo SARLAFT. Analiza la siguiente noticia y responde SOLO con un JSON válido, sin texto adicional, sin markdown.

INSTRUCCIONES:
1. Para cada persona mencionada, incluye su nombre completo y alias si aparece.
2. En el campo "nombre" escribe: "Nombre completo (alias)".
3. El análisis de riesgo debe ser contextual.

Estructura JSON:
{
  "titulo": "Título de la noticia",
  "medio": "Medio de comunicación",
  "fecha": "Fecha del artículo",
  "lugar": "Ciudad, departamento, país",
  "resumen": "Resumen general de 3-4 frases",
  "hechos_clave": ["hecho 1", "hecho 2", "hecho 3"],
  "personas": [
    {
      "nombre": "Nombre completo (alias)",
      "rol_en_hechos": "qué hizo / qué le imputan",
      "cargo_o_actividad": "cargo o actividad conocida",
      "analisis_riesgo": "análisis corto (2-3 frases)",
      "nivel_riesgo_sugerido": "alto, medio o bajo"
    }
  ]
}

Noticia:
"""${articulo}"""`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });
    
    if (!response.ok) {
      let errorMsg = '';
      try {
        const errorData = await response.json();
        errorMsg = errorData.error?.message || '';
      } catch (e) {}
      
      if (response.status === 403) {
        throw new Error('❌ API Key inválida. Verifica tu key.');
      } else if (response.status === 429) {
        throw new Error('❌ Límite de peticiones excedido. Espera unos segundos.');
      } else {
        throw new Error(`❌ Error ${response.status}: ${errorMsg || 'Error desconocido'}`);
      }
    }
    
    const json = await response.json();
    
    if (!json.candidates || !json.candidates[0] || !json.candidates[0].content) {
      throw new Error('❌ Respuesta de IA inesperada.');
    }
    
    let text = json.candidates[0].content.parts[0].text.trim();
    text = text.replace(/```json|```/g, "").trim();
    
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('❌ La IA no devolvió un JSON válido.');
    }
    
    if (!data.titulo || !data.personas || !data.personas.length) {
      throw new Error('❌ La IA no pudo extraer información suficiente.');
    }
    
    renderReport();
    document.getElementById('inputPanel').style.display = 'none';
    document.getElementById('report').style.display = 'block';
    
    status.textContent = '✅ Análisis completado';
    status.style.color = '#2e7d32';
    
  } catch (e) {
    alert(e.message);
    status.textContent = '❌ Error al analizar';
    status.style.color = '#b3261e';
  } finally {
    btn.disabled = false;
  }
}

function renderReport() {
  document.getElementById('r-titulo').textContent = data.titulo || '—';
  document.getElementById('r-fecha').textContent = data.fecha || '—';
  document.getElementById('r-lugar').textContent = data.lugar || '—';
  document.getElementById('r-medio').textContent = data.medio || '—';
  document.getElementById('r-resumen').textContent = data.resumen || '';

  const uh = document.getElementById('r-hechos');
  uh.innerHTML = '';
  (data.hechos_clave || []).forEach(h => {
    const li = document.createElement('li');
    li.textContent = h;
    uh.appendChild(li);
  });

  const cont = document.getElementById('personas');
  cont.innerHTML = '';
  (data.personas || []).forEach((p, i) => {
    const badgeClass = p.nivel_riesgo_sugerido === 'alto' ? 'b-alto' : (p.nivel_riesgo_sugerido === 'medio' ? 'b-medio' : 'b-bajo');
    const nivel = (p.nivel_riesgo_sugerido || 'medio').toUpperCase();
    
    const div = document.createElement('div');
    div.className = 'persona-card';
    div.innerHTML = `
      <div class="p-head">
        <div class="avatar">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="8" r="4" fill="#fff" opacity=".9"/>
            <path d="M4 20c0-4 3.5-6 8-6s8 2 8 6" fill="#fff" opacity=".9"/>
          </svg>
        </div>
        <div class="info">
          <div class="nombre">${p.nombre || 'Sin identificar'}</div>
          <div class="cargo">${p.cargo_o_actividad || ''}</div>
        </div>
        <span class="badge ${badgeClass}">${nivel}</span>
      </div>
      <div class="p-body">
        <div class="line"><strong>Hechos:</strong> ${p.rol_en_hechos || ''}</div>
        <div class="line"><strong>Análisis de riesgo:</strong> ${p.analisis_riesgo || ''}</div>
      </div>
      
      <!-- CAMPOS DE EDICIÓN - SOLO VISIBLES EN PANTALLA -->
      <div class="edit-fields no-print">
        <div class="grid-2">
          <div>
            <label>Tipo de identificación</label>
            <select id="tipo-${i}">
              <option value="">Desconocido</option>
              <option value="CC">Cédula de Ciudadanía</option>
              <option value="CE">Cédula de Extranjería</option>
              <option value="NIT">NIT</option>
              <option value="Pasaporte">Pasaporte</option>
              <option value="TI">Tarjeta de Identidad</option>
            </select>
          </div>
          <div>
            <label>Número de identificación</label>
            <input type="text" id="num-${i}" placeholder="Ej. 1000123456">
          </div>
        </div>
        <div class="check-row">
          <label><input type="checkbox" id="bcs-${i}"> Cliente BCS</label>
          <label><input type="checkbox" id="fid-${i}"> Cliente Fiduciaria</label>
        </div>
        <div class="grid-2">
          <div>
            <label>Productos BCS</label>
            <input type="text" id="prodbcs-${i}" placeholder="Ej. Cuenta, Corredor...">
          </div>
          <div>
            <label>Productos Fiduciaria</label>
            <input type="text" id="prodfid-${i}" placeholder="Ej. Fideicomiso...">
          </div>
        </div>
      </div>
    `;
    cont.appendChild(div);
  });
}

function volver() {
  document.getElementById('inputPanel').style.display = 'block';
  document.getElementById('report').style.display = 'none';
}

// ✅ FUNCIÓN EXPORTAR PDF CON jsPDF DIRECTO (SIN html2canvas)
function exportarPDF() {
  if (!data || !data.personas || !data.personas.length) {
    alert('⚠️ No hay datos para exportar. Primero analiza una noticia.');
    return;
  }

  const btn = document.querySelector('.gold');
  const originalText = btn.textContent;
  btn.textContent = '⏳ Generando PDF...';
  btn.disabled = true;

  try {
    // Cargar jsPDF y autoTable
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = 210;
    const margin = 15;
    let y = margin;

    // ========== PÁGINA 1: INFORMACIÓN DE LA NOTICIA ==========
    
    // Título principal
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor('#0f1b2d');
    const titulo = data.titulo || 'Sin título';
    const tituloLines = doc.splitTextToSize(titulo, pageWidth - margin * 2);
    doc.text(tituloLines, margin, y);
    y += tituloLines.length * 7 + 5;

    // Línea separadora
    doc.setDrawColor('#c9a227');
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;

    // Fecha, lugar, medio
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor('#6b7280');
    const fecha = data.fecha || '—';
    const lugar = data.lugar || '—';
    const medio = data.medio || '—';
    doc.text(`📅 ${fecha}     📍 ${lugar}     📰 ${medio}`, margin, y);
    y += 8;

    // Resumen general
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor('#0f1b2d');
    doc.text('RESUMEN GENERAL', margin, y);
    y += 6;
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor('#1c2e46');
    const resumen = data.resumen || 'Sin resumen disponible.';
    const resumenLines = doc.splitTextToSize(resumen, pageWidth - margin * 2);
    doc.text(resumenLines, margin, y);
    y += resumenLines.length * 5.5 + 8;

    // Hechos clave
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor('#0f1b2d');
    doc.text('HECHOS CLAVE', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor('#1c2e46');
    const hechos = data.hechos_clave || [];
    hechos.forEach((h, idx) => {
      const bullet = `• ${h}`;
      const lines = doc.splitTextToSize(bullet, pageWidth - margin * 2 - 4);
      doc.text(lines, margin + 2, y);
      y += lines.length * 5.5 + 2;
    });
    y += 6;

    // ========== PÁGINAS SIGUIENTES: PERSONAS ==========
    const personas = data.personas || [];
    
    personas.forEach((p, idx) => {
      // Verificar si necesitamos nueva página
      if (y > 260) {
        doc.addPage();
        y = margin;
      }

      // Línea separadora entre personas
      if (idx > 0) {
        doc.setDrawColor('#eef0f4');
        doc.setLineWidth(0.3);
        doc.line(margin, y, pageWidth - margin, y);
        y += 6;
      }

      // Nombre y alias
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor('#0f1b2d');
      const nombreCompleto = p.nombre || 'Sin identificar';
      doc.text(nombreCompleto, margin, y);
      y += 5;

      // Cargo
      doc.setFontSize(10.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor('#6b7280');
      const cargo = p.cargo_o_actividad || '';
      if (cargo) {
        doc.text(cargo, margin, y);
        y += 5;
      }

      // Nivel de riesgo (badge)
      const nivel = (p.nivel_riesgo_sugerido || 'medio').toUpperCase();
      const colorNivel = nivel === 'ALTO' ? '#b3261e' : (nivel === 'MEDIO' ? '#b9770e' : '#2e7d32');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(colorNivel);
      doc.text(`[ ${nivel} ]`, pageWidth - margin - 30, y - 5);
      
      // Restaurar color
      doc.setTextColor('#1c2e46');
      y += 3;

      // Hechos
      doc.setFontSize(10.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor('#0f1b2d');
      doc.text('Hechos:', margin, y);
      y += 4.5;
      
      doc.setFont('helvetica', 'normal');
      doc.setTextColor('#1c2e46');
      const hechosPersona = p.rol_en_hechos || 'No especificado.';
      const hechosLines = doc.splitTextToSize(hechosPersona, pageWidth - margin * 2);
      doc.text(hechosLines, margin + 4, y);
      y += hechosLines.length * 5 + 4;

      // Análisis de riesgo
      doc.setFontSize(10.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor('#0f1b2d');
      doc.text('Análisis de riesgo:', margin, y);
      y += 4.5;
      
      doc.setFont('helvetica', 'normal');
      doc.setTextColor('#1c2e46');
      const analisis = p.analisis_riesgo || 'Sin análisis disponible.';
      const analisisLines = doc.splitTextToSize(analisis, pageWidth - margin * 2);
      doc.text(analisisLines, margin + 4, y);
      y += analisisLines.length * 5 + 6;

      // ========== TABLA DE DATOS DEL USUARIO ==========
      // Obtener datos de los campos de edición
      const datos = obtenerDatosPersona(idx);
      
      const tipoLabel = datos.tipo || 'Desconocido';
      const numLabel = datos.num || 'No registrado';
      const bcsLabel = datos.bcs ? 'Sí' : 'No';
      const fidLabel = datos.fid ? 'Sí' : 'No';
      const prodbcsLabel = datos.prodbcs ? ` (${datos.prodbcs})` : '';
      const prodfidLabel = datos.prodfid ? ` (${datos.prodfid})` : '';

      // Dibujar tabla con autoTable
      const tableData = [
        ['Tipo de identificación', tipoLabel, 'Número de identificación', numLabel],
        ['Cliente BCS', `${bcsLabel}${prodbcsLabel}`, 'Cliente Fiduciaria', `${fidLabel}${prodfidLabel}`]
      ];

      doc.autoTable({
        startY: y,
        head: [],
        body: tableData,
        theme: 'striped',
        styles: {
          fontSize: 9,
          cellPadding: 2,
          valign: 'middle'
        },
        columnStyles: {
          0: { fontStyle: 'bold', fillColor: '#f8f9fa', cellWidth: 35 },
          1: { cellWidth: 45 },
          2: { fontStyle: 'bold', fillColor: '#f8f9fa', cellWidth: 35 },
          3: { cellWidth: 45 }
        },
        margin: { left: margin, right: margin },
        tableWidth: pageWidth - margin * 2,
        didDrawPage: function(data) {
          // Actualizar y después de la tabla
          y = data.cursor.y + 4;
        }
      });

      // Actualizar y después de la tabla
      y = doc.lastAutoTable.finalY + 4;
    });

    // ========== PIE DE PÁGINA ==========
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor('#6b7280');
    doc.text('Informe generado internamente — SARLAFT · Confidencial', pageWidth / 2, 285, { align: 'center' });

    // ========== GUARDAR PDF ==========
    doc.save((data.titulo || 'informe_sarlaft').substring(0, 40).replace(/[^a-zA-Z0-9]/g, '_') + '.pdf');
    
    btn.textContent = originalText;
    btn.disabled = false;

  } catch (err) {
    console.error('Error:', err);
    alert('❌ Hubo un error generando el PDF. Intenta nuevamente.');
    btn.textContent = originalText;
    btn.disabled = false;
  }
}