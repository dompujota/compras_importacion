import http from 'http';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { ImportsService } from './src/lib/services/imports.service';
import { CrearOrdenCompraSchema } from './src/lib/validators/purchases';
import { RecepcionSerializadaSchema } from './src/lib/validators/reception';

const PORT = 3000;
const DB_PATH = path.join(process.cwd(), 'datos-guardados.json');

interface BaseDatosLocal {
  ordenes: any[];
  recepciones: any[];
  importaciones: any[];
}

function cargarDB(): BaseDatosLocal {
  if (!fs.existsSync(DB_PATH)) {
    const inicial: BaseDatosLocal = { ordenes: [], recepciones: [], importaciones: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(inicial, null, 2), 'utf-8');
    return inicial;
  }
  try {
    const contenido = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(contenido);
    return {
      ordenes: Array.isArray(parsed.ordenes) ? parsed.ordenes : [],
      recepciones: Array.isArray(parsed.recepciones) ? parsed.recepciones : [],
      importaciones: Array.isArray(parsed.importaciones) ? parsed.importaciones : [],
    };
  } catch {
    return { ordenes: [], recepciones: [], importaciones: [] };
  }
}

function guardarDB(db: BaseDatosLocal) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

const htmlPage = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Módulo de Compras, Recepción e Importaciones</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, sans-serif; }
    body { margin: 0; background: #0f172a; color: #e2e8f0; padding: 24px; }
    .container { max-width: 1120px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 16px; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }
    h1 { margin: 0; font-size: 1.5rem; color: #38bdf8; }
    .badges { display: flex; gap: 8px; flex-wrap: wrap; }
    .badge { background: #1e293b; border: 1px solid #38bdf8; color: #38bdf8; padding: 6px 12px; border-radius: 999px; font-size: 0.82rem; }
    .badge-ok { border-color: #22c55e; color: #4ade80; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; margin-bottom: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 20px; margin-bottom: 20px; }
    h2 { margin-top: 0; font-size: 1.15rem; color: #f8fafc; border-bottom: 1px solid #334155; padding-bottom: 10px; display: flex; justify-content: space-between; align-items: center; }
    label { display: block; font-size: 0.85rem; color: #94a3b8; margin-top: 10px; margin-bottom: 4px; }
    input, select { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; font-size: 0.92rem; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .row-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    button { margin-top: 14px; padding: 10px 14px; border: none; border-radius: 8px; background: #0284c7; color: #fff; font-weight: 600; cursor: pointer; width: 100%; }
    button:hover { background: #0369a1; }
    .btn-secondary { background: #475569; margin-top: 8px; }
    .btn-secondary:hover { background: #64748b; }
    .btn-danger { background: #991b1b; width: auto; margin-top: 0; padding: 6px 12px; font-size: 0.8rem; }
    .btn-danger:hover { background: #b91c1c; }
    .result { margin-top: 14px; padding: 12px; border-radius: 8px; font-size: 0.88rem; white-space: pre-wrap; word-break: break-word; display: none; }
    .ok { display: block; background: #052e16; border: 1px solid #22c55e; color: #bbf7d0; }
    .err { display: block; background: #450a0a; border: 1px solid #ef4444; color: #fecaca; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 0.88rem; }
    th, td { border: 1px solid #334155; padding: 9px; text-align: left; }
    th { background: #0f172a; color: #38bdf8; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; }
    .kpi { background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 12px; text-align: center; }
    .kpi span { display: block; font-size: 0.8rem; color: #94a3b8; }
    .kpi strong { font-size: 1.25rem; color: #4ade80; }
    .empty { color: #64748b; font-size: 0.88rem; font-style: italic; margin: 8px 0; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1>Módulo de Compras, Recepción e Importaciones</h1>
        <small style="color:#94a3b8;">Backend en vivo: TypeScript + Zod + Persistencia Automática</small>
      </div>
      <div class="badges">
        <span class="badge badge-ok">Guardado automático: datos-guardados.json</span>
        <span class="badge">http://localhost:3000</span>
      </div>
    </header>

    <div class="grid">
      <section class="card" style="margin-bottom:0;">
        <h2>1. Orden de Compra (CP-01 · Zod)</h2>
        <div class="row">
          <div>
            <label>Código de Orden</label>
            <input id="oc-codigo" value="OC-2026-001" />
          </div>
          <div>
            <label>Estado Inicial</label>
            <select id="oc-estado">
              <option value="PENDIENTE">PENDIENTE</option>
              <option value="BORRADOR">BORRADOR</option>
            </select>
          </div>
        </div>
        <div class="row">
          <div>
            <label>Proveedor ID</label>
            <input id="oc-proveedor" value="PROV-APPLE-01" />
          </div>
          <div>
            <label>Bodega Destino</label>
            <input id="oc-bodega" value="BOD-QUITO-NORTE" />
          </div>
        </div>
        <div class="row-3">
          <div>
            <label>SKU</label>
            <input id="oc-sku" value="SKU-IPHONE-16" />
          </div>
          <div>
            <label>Cantidad</label>
            <input id="oc-cant" type="number" value="10" />
          </div>
          <div>
            <label>Costo Unit. ($)</label>
            <input id="oc-costo" type="number" value="850" />
          </div>
        </div>
        <button onclick="validarOrden()">Validar y Guardar Orden</button>
        <div id="res-orden" class="result"></div>
      </section>

      <section class="card" style="margin-bottom:0;">
        <h2>2. Recepción Escáner HID (CP-03 · IMEI)</h2>
        <div class="row">
          <div>
            <label>SKU</label>
            <input id="rec-sku" value="SKU-IPHONE-16" />
          </div>
          <div>
            <label>Ubicación</label>
            <input id="rec-ubi" value="ESTANTE-A1" />
          </div>
        </div>
        <label>Número de Serie</label>
        <input id="rec-serial" value="SN-99887766" />
        <label>IMEI (15 dígitos exactos)</label>
        <input id="rec-imei" value="356789012345678" />
        <button onclick="validarRecepcion()">Procesar y Guardar Escaneo</button>
        <div class="row">
          <button class="btn-secondary" onclick="probarImei('356789012345678')">IMEI Válido</button>
          <button class="btn-secondary" onclick="probarImei('12345')">IMEI Inválido</button>
        </div>
        <div id="res-rec" class="result"></div>
      </section>
    </div>

    <section class="card">
      <h2>3. Cálculo de Costos de Importación (HU-05 · CIF y Prorrateo)</h2>
      <div class="row-3">
        <div>
          <label>Flete Internacional ($)</label>
          <input id="imp-flete" type="number" value="450" />
        </div>
        <div>
          <label>Seguro ($)</label>
          <input id="imp-seguro" type="number" value="120" />
        </div>
        <div>
          <label>Documentación ($)</label>
          <input id="imp-doc" type="number" value="80" />
        </div>
      </div>
      <div class="row-3">
        <div>
          <label>Impuestos Nacionalización ($)</label>
          <input id="imp-imp" type="number" value="650" />
        </div>
        <div>
          <label>Tipo de Cambio</label>
          <input id="imp-tc" type="number" step="0.01" value="1.0" />
        </div>
        <div style="display:flex; align-items:flex-end;">
          <button onclick="calcularImportacion()" style="margin-top:0;">Calcular y Guardar</button>
        </div>
      </div>

      <div id="imp-kpis" class="kpis" style="display:none;">
        <div class="kpi"><span>Valor FOB Total</span><strong id="kpi-fob">$0</strong></div>
        <div class="kpi"><span>Valor CIF Total</span><strong id="kpi-cif">$0</strong></div>
        <div class="kpi"><span>Costo Total Importación</span><strong id="kpi-total">$0</strong></div>
      </div>

      <table id="imp-tabla" style="display:none;">
        <thead>
          <tr>
            <th>SKU</th>
            <th>Cantidad</th>
            <th>Costo FOB Unit.</th>
            <th>Costo Real Unit. (Adquisición)</th>
            <th>Costo Total Línea</th>
          </tr>
        </thead>
        <tbody id="imp-body"></tbody>
      </table>
    </section>

    <section class="card">
      <h2>
        <span>4. Historial Guardado Automáticamente</span>
        <button class="btn-danger" onclick="limpiarHistorial()">Limpiar registros</button>
      </h2>
      <div class="kpis" style="margin-top:0; margin-bottom:16px;">
        <div class="kpi"><span>Órdenes Guardadas</span><strong id="cnt-ordenes">0</strong></div>
        <div class="kpi"><span>Unidades Escaneadas</span><strong id="cnt-rec">0</strong></div>
        <div class="kpi"><span>Importaciones Calculadas</span><strong id="cnt-imp">0</strong></div>
      </div>

      <h3 style="font-size:0.95rem; color:#38bdf8; margin-bottom:6px;">Órdenes de Compra</h3>
      <div id="hist-ordenes"></div>

      <h3 style="font-size:0.95rem; color:#38bdf8; margin-top:16px; margin-bottom:6px;">Unidades Serializadas (Escáner HID)</h3>
      <div id="hist-rec"></div>

      <h3 style="font-size:0.95rem; color:#38bdf8; margin-top:16px; margin-bottom:6px;">Liquidaciones de Importación</h3>
      <div id="hist-imp"></div>
    </section>
  </div>

  <script>
    async function cargarHistorial() {
      const res = await fetch('/api/historial');
      const db = await res.json();
      renderHistorial(db);
    }

    function renderHistorial(db) {
      document.getElementById('cnt-ordenes').textContent = db.ordenes.length;
      document.getElementById('cnt-rec').textContent = db.recepciones.length;
      document.getElementById('cnt-imp').textContent = db.importaciones.length;

      const contOrd = document.getElementById('hist-ordenes');
      if (!db.ordenes.length) {
        contOrd.innerHTML = '<p class="empty">Aún no hay órdenes guardadas.</p>';
      } else {
        let rows = db.ordenes.map(function (o) {
          const item = o.detalles[0];
          return '<tr><td>' + o.fecha + '</td><td>' + o.codigo + '</td><td>' + o.proveedorId + '</td><td>' + o.estadoInicial + '</td><td>' + item.productoId + ' (x' + item.cantidadSolicitada + ')</td></tr>';
        }).join('');
        contOrd.innerHTML = '<table><thead><tr><th>Fecha</th><th>Código</th><th>Proveedor</th><th>Estado</th><th>Detalle</th></tr></thead><tbody>' + rows + '</tbody></table>';
      }

      const contRec = document.getElementById('hist-rec');
      if (!db.recepciones.length) {
        contRec.innerHTML = '<p class="empty">Aún no hay unidades escaneadas.</p>';
      } else {
        let rows = db.recepciones.map(function (r) {
          return '<tr><td>' + r.fecha + '</td><td>' + r.sku + '</td><td>' + r.serial + '</td><td>' + (r.imei || '-') + '</td><td>' + r.ubicacion + '</td></tr>';
        }).join('');
        contRec.innerHTML = '<table><thead><tr><th>Fecha</th><th>SKU</th><th>Serial</th><th>IMEI</th><th>Ubicación</th></tr></thead><tbody>' + rows + '</tbody></table>';
      }

      const contImp = document.getElementById('hist-imp');
      if (!db.importaciones.length) {
        contImp.innerHTML = '<p class="empty">Aún no hay cálculos guardados.</p>';
      } else {
        let rows = db.importaciones.map(function (i) {
          return '<tr><td>' + i.fecha + '</td><td>$' + i.valorFobTotal + '</td><td>$' + i.valorCif + '</td><td><strong>$' + i.costoTotalImportacion + '</strong></td></tr>';
        }).join('');
        contImp.innerHTML = '<table><thead><tr><th>Fecha</th><th>FOB Total</th><th>CIF Total</th><th>Costo Total</th></tr></thead><tbody>' + rows + '</tbody></table>';
      }
    }

    async function validarOrden() {
      const payload = {
        codigo: document.getElementById('oc-codigo').value,
        proveedorId: document.getElementById('oc-proveedor').value,
        bodegaDestinoId: document.getElementById('oc-bodega').value,
        estadoInicial: document.getElementById('oc-estado').value,
        detalles: [
          {
            productoId: document.getElementById('oc-sku').value,
            cantidadSolicitada: Number(document.getElementById('oc-cant').value),
            costoUnitario: Number(document.getElementById('oc-costo').value)
          }
        ]
      };
      const res = await fetch('/api/orden', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      const box = document.getElementById('res-orden');
      if (data.success) {
        box.className = 'result ok';
        box.textContent = 'ORDEN APROBADA Y GUARDADA AUTOMÁTICAMENTE:\\n' + JSON.stringify(data.data, null, 2);
        renderHistorial(data.historial);
      } else {
        box.className = 'result err';
        box.textContent = 'BLOQUEADA:\\n' + data.error;
      }
    }

    function probarImei(valor) {
      document.getElementById('rec-imei').value = valor;
      validarRecepcion();
    }

    async function validarRecepcion() {
      const payload = {
        ordenCompraId: 'ord-001',
        detalleOrdenId: 'det-001',
        sku: document.getElementById('rec-sku').value,
        serial: document.getElementById('rec-serial').value,
        imei: document.getElementById('rec-imei').value,
        ubicacion: document.getElementById('rec-ubi').value
      };
      const res = await fetch('/api/recepcion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      const box = document.getElementById('res-rec');
      if (data.success) {
        box.className = 'result ok';
        box.textContent = 'ESCANEO VÁLIDO Y GUARDADO AUTOMÁTICAMENTE:\\nSerial: ' + data.data.serial + ' | IMEI: ' + data.data.imei;
        renderHistorial(data.historial);
      } else {
        box.className = 'result err';
        box.textContent = 'LECTURA RECHAZADA:\\n' + data.error;
      }
    }

    async function calcularImportacion() {
      const items = [
        { sku: 'SKU-IPHONE-16', cantidad: 10, precioFobUnitario: 850 },
        { sku: 'SKU-CARGADOR-20W', cantidad: 25, precioFobUnitario: 15 }
      ];
      const payload = {
        valorFobTotal: 8875,
        fleteInternacional: Number(document.getElementById('imp-flete').value),
        seguro: Number(document.getElementById('imp-seguro').value),
        gastosDocumentacion: Number(document.getElementById('imp-doc').value),
        impuestosNacionalizacion: Number(document.getElementById('imp-imp').value),
        tipoCambio: Number(document.getElementById('imp-tc').value),
        items: items
      };
      const res = await fetch('/api/importacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      document.getElementById('imp-kpis').style.display = 'grid';
      document.getElementById('kpi-fob').textContent = '$' + data.resultado.valorFobTotal;
      document.getElementById('kpi-cif').textContent = '$' + data.resultado.valorCif;
      document.getElementById('kpi-total').textContent = '$' + data.resultado.costoTotalImportacion;

      const tbody = document.getElementById('imp-body');
      tbody.innerHTML = '';
      data.resultado.desgloseItems.forEach(function (item) {
        const tr = document.createElement('tr');
        tr.innerHTML =
          '<td>' + item.sku + '</td>' +
          '<td>' + item.cantidad + '</td>' +
          '<td>$' + item.costoUnitarioFob + '</td>' +
          '<td><strong>$' + item.costoUnitarioAdquisicion + '</strong></td>' +
          '<td>$' + item.costoTotalLinea + '</td>';
        tbody.appendChild(tr);
      });
      document.getElementById('imp-tabla').style.display = 'table';
      renderHistorial(data.historial);
    }

    async function limpiarHistorial() {
      const res = await fetch('/api/historial', { method: 'DELETE' });
      const db = await res.json();
      renderHistorial(db);
    }

    cargarHistorial();
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(htmlPage);
    return;
  }

  if (req.method === 'GET' && req.url === '/api/historial') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(cargarDB()));
    return;
  }

  if (req.method === 'DELETE' && req.url === '/api/historial') {
    const vacio: BaseDatosLocal = { ordenes: [], recepciones: [], importaciones: [] };
    guardarDB(vacio);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(vacio));
    return;
  }

  if (req.method === 'POST' && req.url === '/api/orden') {
    const body = await readJsonBody(req);
    const parsed = CrearOrdenCompraSchema.safeParse(body);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('\n');
      res.end(JSON.stringify({ success: false, error: msg }));
      return;
    }
    const db = cargarDB();
    if (db.ordenes.some((o) => o.codigo === parsed.data.codigo)) {
      res.end(JSON.stringify({ success: false, error: `El código de orden ${parsed.data.codigo} ya existe.` }));
      return;
    }
    db.ordenes.unshift({ fecha: new Date().toLocaleTimeString(), ...parsed.data });
    guardarDB(db);
    res.end(JSON.stringify({ success: true, data: parsed.data, historial: db }));
    return;
  }

  if (req.method === 'POST' && req.url === '/api/recepcion') {
    const body = await readJsonBody(req);
    const parsed = RecepcionSerializadaSchema.safeParse(body);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('\n');
      res.end(JSON.stringify({ success: false, error: msg }));
      return;
    }
    const db = cargarDB();
    const duplicado = db.recepciones.some(
      (r) => r.serial === parsed.data.serial || (parsed.data.imei && r.imei === parsed.data.imei)
    );
    if (duplicado) {
      res.end(
        JSON.stringify({
          success: false,
          error: `Duplicado: El serial ${parsed.data.serial} o IMEI ya fue registrado.`,
        })
      );
      return;
    }
    db.recepciones.unshift({ fecha: new Date().toLocaleTimeString(), ...parsed.data });
    guardarDB(db);
    res.end(JSON.stringify({ success: true, data: parsed.data, historial: db }));
    return;
  }

  if (req.method === 'POST' && req.url === '/api/importacion') {
    const body = await readJsonBody(req);
    const resultado = ImportsService.calcularDistribucionCostos(body);
    const db = cargarDB();
    db.importaciones.unshift({ fecha: new Date().toLocaleTimeString(), ...resultado });
    guardarDB(db);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ resultado, historial: db }));
    return;
  }

  res.writeHead(404);
  res.end('Ruta no encontrada');
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log('====================================================');
  console.log(`  SERVIDOR ACTIVO: ${url}`);
  console.log(`  PERSISTENCIA:    ${DB_PATH}`);
  console.log('====================================================');
  exec(`start ${url}`);
});
