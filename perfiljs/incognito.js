import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

(function () {
  'use strict';

  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ';

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  const MAX = 280;
  const VIDA_MS = 24 * 60 * 60 * 1000;
  const DOS_HORAS = 2 * 60 * 60 * 1000;
  const ANILLO = 2 * Math.PI * 11; // circunferencia del anillo del contador

  // Estado
  let usuarioId = null;
  let publicaciones = [];
  let orden = 'recientes';
  let cargaId = 0;
  let publicando = false;
  const abiertas = new Set(); // confesiones con respuestas desplegadas

  const $ = (id) => document.getElementById(id);

  // Evita inyección de HTML con texto de usuarios
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  const ico = (nombre, extra = '') =>
    `<svg class="ico ${extra}" aria-hidden="true"><use href="#i-${nombre}"></use></svg>`;

  // ============= TOASTS =============
  function toast(msg, tipo = 'info') {
    let c = $('toasts');
    if (!c) {
      c = document.createElement('div');
      c.id = 'toasts';
      c.setAttribute('aria-live', 'polite');
      document.body.appendChild(c);
    }
    const t = document.createElement('div');
    t.className = `toast toast-${tipo}`;
    t.innerHTML = `${ico(tipo === 'ok' ? 'check' : tipo === 'error' ? 'alert' : 'info')}<span>${esc(msg)}</span>`;
    c.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, 3500);
  }

  // ============= TIEMPOS =============
  function hace(fecha) {
    if (!fecha) return '';
    const m = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
    if (m < 1) return 'Hace un momento';
    if (m < 60) return `Hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `Hace ${h} h`;
    return `Hace ${Math.floor(h / 24)} d`;
  }

  function textoCorto(ms) {
    const m = Math.max(1, Math.ceil(ms / 60000));
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h`;
  }

  function expira(fecha) {
    const ms = new Date(fecha).getTime() + VIDA_MS - Date.now();
    return {
      ms,
      txt: ms <= 0 ? 'Por expirar' : `Expira en ${textoCorto(ms)}`,
      urgente: ms < DOS_HORAS
    };
  }

  function actualizarTiempos() {
    document.querySelectorAll('.js-tiempo').forEach(el => {
      el.textContent = hace(el.dataset.ts);
    });
    document.querySelectorAll('.js-expira').forEach(el => {
      const e = expira(el.dataset.ts);
      el.classList.toggle('urgente', e.urgente);
      el.querySelector('span').textContent = e.txt;
    });
    actualizarEstadisticas();
  }

  // ============= SESIÓN =============
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast('Debes iniciar sesión para continuar', 'error');
      setTimeout(() => { window.location.href = '../login.html'; }, 1500);
      return;
    }
    usuarioId = session.user.id;
    cargarPublicaciones();
  }

  // ============= CONTADOR =============
  function actualizarContador() {
    const input = $('contenido');
    const counter = $('charCounter');
    const contador = $('contador');
    const anillo = $('anilloValor');
    const btn = $('btn-publicar');
    if (!input || !counter || !btn) return;

    const len = input.value.length;
    counter.textContent = `${len} / ${MAX}`;

    contador.classList.toggle('warning', len > MAX - 20 && len <= MAX - 10);
    contador.classList.toggle('danger', len > MAX - 10);

    anillo.style.strokeDashoffset = ANILLO * (1 - Math.min(len / MAX, 1));

    btn.disabled = publicando || len === 0 || input.value.trim() === '' || len > MAX;

    // Auto-resize
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 320) + 'px';
  }

  // ============= RENDER =============
  const AVATAR = `<div class="avatar">${ico('user', 'ico-fill')}</div>`;
  const AVATAR_SM = `<div class="avatar sm">${ico('user', 'ico-fill')}</div>`;

  function skeleton() {
    const item = `
      <div class="skeleton">
        <div class="sk sk-avatar"></div>
        <div>
          <div class="sk sk-linea corta"></div>
          <div class="sk sk-linea"></div>
          <div class="sk sk-linea media"></div>
        </div>
      </div>`;
    return item.repeat(3);
  }

  function vacio() {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${ico('chat')}</div>
        <div class="empty-state-text">Aún no hay confesiones</div>
        <div class="empty-state-subtext">Sé la primera persona en compartir algo de forma anónima.</div>
        <button class="btn-primario" data-accion="escribir">Escribir una confesión</button>
      </div>`;
  }

  function errorEstado() {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${ico('alert')}</div>
        <div class="empty-state-text">No pudimos cargar las confesiones</div>
        <div class="empty-state-subtext">Revisa tu conexión e inténtalo otra vez.</div>
        <button class="btn-primario" data-accion="reintentar">Reintentar</button>
      </div>`;
  }

  function tarjeta(pub) {
    const resp = (pub.respuestas_incognito || [])
      .slice()
      .sort((a, b) => new Date(a.fecha_respuesta) - new Date(b.fecha_respuesta));
    const id = String(pub.id);
    const abierta = abiertas.has(id);
    const ex = expira(pub.fecha_publicacion);

    const respuestasHtml = resp.length
      ? `<div class="respuestas-lista">${resp.map(r => `
          <div class="respuesta">
            ${AVATAR_SM}
            <div>
              <span class="respuesta-author">Anónimo</span><span class="respuesta-time js-tiempo" data-ts="${esc(r.fecha_respuesta)}">${esc(hace(r.fecha_respuesta))}</span>
              <div class="respuesta-text">${esc(r.respuesta)}</div>
            </div>
          </div>`).join('')}</div>`
      : `<p class="sin-respuestas">Aún no hay respuestas. Escribe la primera.</p>`;

    return `
      <article class="publicacion" data-id="${esc(id)}">
        ${AVATAR}
        <div class="publicacion-main">
          <div class="publicacion-info">
            <span class="publicacion-author">Anónimo</span>
            <span class="publicacion-time js-tiempo" data-ts="${esc(pub.fecha_publicacion)}">${esc(hace(pub.fecha_publicacion))}</span>
            <span class="chip-expira js-expira ${ex.urgente ? 'urgente' : ''}" data-ts="${esc(pub.fecha_publicacion)}">${ico('clock')}<span>${esc(ex.txt)}</span></span>
          </div>

          <p class="publicacion-content">${esc(pub.contenido)}</p>

          <div class="publicacion-acciones">
            <button class="btn-accion btn-toggle ${abierta ? 'activo' : ''}" data-id="${esc(id)}" aria-expanded="${abierta}">
              ${ico('chat')}<span>${resp.length} ${resp.length === 1 ? 'respuesta' : 'respuestas'}</span>
            </button>
          </div>

          <div class="respuestas-panel" ${abierta ? '' : 'hidden'}>
            ${respuestasHtml}
            <div class="responder-area">
              ${AVATAR_SM}
              <div>
                <textarea rows="1" maxlength="${MAX}" placeholder="Responde anónimamente..." data-id="${esc(id)}"></textarea>
                <div class="responder-pie">
                  <button class="btn-responder" data-id="${esc(id)}" disabled>${ico('send')}<span>Responder</span></button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>`;
  }

  function actualizarEstadisticas() {
    const conf = publicaciones.length;
    const resp = publicaciones.reduce((n, p) => n + (p.respuestas_incognito?.length || 0), 0);

    $('stat-confesiones').textContent = conf;
    $('stat-respuestas').textContent = resp;

    if (!conf) {
      $('stat-expira').textContent = '—';
      return;
    }
    const minMs = Math.min(...publicaciones.map(p => expira(p.fecha_publicacion).ms));
    $('stat-expira').textContent = minMs <= 0 ? 'ya' : textoCorto(minMs);
  }

  function ajustar(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  }

  function habilitar(ta) {
    const btn = ta.closest('.responder-area')?.querySelector('.btn-responder');
    if (btn) btn.disabled = !ta.value.trim();
  }

  function render() {
    const lista = $('lista-incognito');

    // Conservar borradores de respuestas
    const borradores = new Map();
    lista.querySelectorAll('textarea[data-id]').forEach(t => {
      if (t.value) borradores.set(t.dataset.id, t.value);
    });

    actualizarEstadisticas();

    if (!publicaciones.length) {
      lista.innerHTML = vacio();
      return;
    }

    const items = [...publicaciones];
    if (orden === 'populares') {
      items.sort((a, b) =>
        (b.respuestas_incognito?.length || 0) - (a.respuestas_incognito?.length || 0) ||
        new Date(b.fecha_publicacion) - new Date(a.fecha_publicacion)
      );
    }

    lista.innerHTML = items.map(tarjeta).join('');

    borradores.forEach((valor, id) => {
      const ta = lista.querySelector(`textarea[data-id="${CSS.escape(id)}"]`);
      if (ta) { ta.value = valor; ajustar(ta); habilitar(ta); }
    });
  }

  // ============= DATOS =============
  async function cargarPublicaciones(silencioso = false) {
    const lista = $('lista-incognito');
    if (!lista) return;

    const miCarga = ++cargaId;
    if (!silencioso) lista.innerHTML = skeleton();

    const hace24h = new Date(Date.now() - VIDA_MS).toISOString();

    const { data, error } = await supabase
      .from('incognito')
      .select(`
        id,
        contenido,
        fecha_publicacion,
        respuestas_incognito (
          id,
          respuesta,
          fecha_respuesta
        )
      `)
      .gt('fecha_publicacion', hace24h)
      .order('fecha_publicacion', { ascending: false });

    if (miCarga !== cargaId) return;

    if (error) {
      console.error(error);
      if (!silencioso) lista.innerHTML = errorEstado();
      else toast('No se pudo actualizar la lista', 'error');
      return;
    }

    publicaciones = data || [];
    render();
  }

  // ============= PUBLICAR =============
  async function publicarConfesion() {
    const input = $('contenido');
    const btn = $('btn-publicar');
    if (!input || !btn || publicando || !usuarioId) return;

    const contenido = input.value.trim();

    if (!contenido) {
      toast('Escribe algo para confesar', 'error');
      return;
    }
    if (contenido.length > MAX) {
      toast(`El texto es demasiado largo (máximo ${MAX} caracteres)`, 'error');
      return;
    }

    publicando = true;
    const label = btn.querySelector('span');
    const original = label.textContent;
    label.textContent = 'Publicando...';
    btn.disabled = true;

    const { error } = await supabase.from('incognito').insert([
      { usuario_id: usuarioId, contenido }
    ]);

    publicando = false;
    label.textContent = original;

    if (error) {
      console.error(error);
      toast('Error al publicar. Inténtalo de nuevo', 'error');
      actualizarContador();
      return;
    }

    input.value = '';
    actualizarContador();
    toast('Confesión publicada', 'ok');

    // Volver a "Recientes" para ver la nueva confesión arriba
    orden = 'recientes';
    document.querySelectorAll('.tab').forEach(t =>
      t.setAttribute('aria-selected', String(t.dataset.orden === 'recientes'))
    );
    cargarPublicaciones(true);
  }

  // ============= RESPONDER =============
  async function responder(btn) {
    const id = btn.dataset.id;
    const ta = $('lista-incognito').querySelector(`textarea[data-id="${CSS.escape(id)}"]`);
    if (!ta || !usuarioId) return;

    const texto = ta.value.trim();
    if (!texto) {
      toast('Escribe una respuesta', 'error');
      return;
    }

    btn.disabled = true;
    const label = btn.querySelector('span');
    label.textContent = 'Enviando...';

    const { error } = await supabase.from('respuestas_incognito').insert([
      { incognito_id: id, usuario_id: usuarioId, respuesta: texto }
    ]);

    if (error) {
      console.error(error);
      toast('Error al responder. Inténtalo de nuevo', 'error');
      label.textContent = 'Responder';
      btn.disabled = false;
      return;
    }

    ta.value = '';
    abiertas.add(id);
    toast('Respuesta enviada', 'ok');
    cargarPublicaciones(true);
  }

  function alternar(btn) {
    const id = btn.dataset.id;
    const panel = btn.closest('.publicacion').querySelector('.respuestas-panel');
    const abrir = panel.hidden;

    panel.hidden = !abrir;
    btn.classList.toggle('activo', abrir);
    btn.setAttribute('aria-expanded', String(abrir));

    if (abrir) {
      abiertas.add(id);
      panel.querySelector('textarea')?.focus();
    } else {
      abiertas.delete(id);
    }
  }

  // ============= EVENTOS =============
  function configurarLista() {
    const lista = $('lista-incognito');

    lista.addEventListener('click', (e) => {
      const t = e.target.closest('.btn-toggle, .btn-responder, [data-accion]');
      if (!t) return;

      if (t.matches('.btn-toggle')) return alternar(t);
      if (t.matches('.btn-responder')) return responder(t);

      if (t.dataset.accion === 'escribir') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        $('contenido').focus({ preventScroll: true });
      } else if (t.dataset.accion === 'reintentar') {
        cargarPublicaciones();
      }
    });

    lista.addEventListener('input', (e) => {
      if (e.target.matches('textarea[data-id]')) {
        ajustar(e.target);
        habilitar(e.target);
      }
    });

    lista.addEventListener('keydown', (e) => {
      if (e.target.matches('textarea[data-id]') && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        const btn = e.target.closest('.responder-area').querySelector('.btn-responder');
        if (!btn.disabled) btn.click();
      }
    });
  }

  // ============= INICIALIZACIÓN =============
  function inicializar() {
    const btnPublicar = $('btn-publicar');
    const input = $('contenido');

    if (btnPublicar) btnPublicar.onclick = publicarConfesion;

    if (input) {
      input.addEventListener('input', actualizarContador);
      input.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !btnPublicar.disabled) {
          e.preventDefault();
          publicarConfesion();
        }
      });
    }

    // Ideas rápidas
    document.querySelectorAll('.chip-idea').forEach(chip => {
      chip.addEventListener('click', () => {
        if (!input.value.trim()) {
          input.value = chip.dataset.texto;
          actualizarContador();
        }
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
    });

    // Pestañas
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        orden = tab.dataset.orden;
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
        render();
      });
    });

    configurarLista();
    actualizarContador();

    // Refrescar "hace X" y "expira en X" cada minuto
    setInterval(actualizarTiempos, 60000);

    validarSesion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

})();