import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

(function () {
  'use strict';

  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ';

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  const MAX = 300;
  const ANILLO = 2 * Math.PI * 11;
  const FALLBACK = '../images/anonimo.jpeg';

  // Estado
  let usuarioId = null;
  let usuarioPerfil = null;
  let publicacion = null; // publicación activa (fila completa) o null
  let publicando = false;
  let respondiendo = false;
  let cargaId = 0;
  const perfilCache = new Map();

  const $ = (id) => document.getElementById(id);

  // Evita inyección de HTML con texto de usuarios
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  const ico = (nombre) => `<svg class="ico" aria-hidden="true"><use href="#i-${nombre}"></use></svg>`;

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
    const m = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
    if (m < 1) return 'Hace un momento';
    if (m < 60) return `Hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `Hace ${h} h`;
    return `Hace ${Math.floor(h / 24)} d`;
  }

  function restante(ms) {
    if (ms <= 0) return 'unos segundos';
    const m = Math.max(1, Math.ceil(ms / 60000));
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? `${h} h ${r} min` : `${h} h`;
  }

  function restanteCorto(ms) {
    if (ms <= 0) return '—';
    const m = Math.max(1, Math.ceil(ms / 60000));
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h`;
  }

  function porcentajeRestante(pub) {
    const ini = new Date(pub.fecha_publicacion).getTime();
    const fin = new Date(pub.fecha_expiracion).getTime();
    const total = Math.max(1, fin - ini);
    return Math.max(0, Math.min(100, ((fin - Date.now()) / total) * 100));
  }

  // ============= PERFILES =============
  async function obtenerDatosPerfil(id) {
    if (perfilCache.has(id)) return perfilCache.get(id);

    const { data } = await supabase
      .from('perfil')
      .select('nombre, foto')
      .eq('id', id)
      .single();

    const perfil = {
      nombre: data?.nombre || 'Anónimo',
      foto: (data?.foto && data.foto.trim()) ? data.foto : FALLBACK
    };

    if (data) perfilCache.set(id, perfil);
    return perfil;
  }

  // ============= SESIÓN =============
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast('Debes iniciar sesión', 'error');
      setTimeout(() => { window.location.href = '../login.html'; }, 1500);
      return;
    }
    usuarioId = session.user.id;
    usuarioPerfil = await obtenerDatosPerfil(usuarioId);

    const av = $('composerAvatar');
    if (av) {
      av.src = usuarioPerfil.foto;
      av.onerror = () => { av.src = FALLBACK; };
    }

    cargarPublicacion();
  }

  // ============= CONTADOR =============
  function actualizarContador() {
    const input = $('contenido');
    const counter = $('charCounter');
    const contador = $('contador');
    const anillo = $('anilloValor');
    const btn = $('btnPublicar');
    if (!input || !btn) return;

    const len = input.value.length;
    counter.textContent = `${len} / ${MAX}`;
    contador.classList.toggle('warning', len > MAX - 30 && len <= MAX - 10);
    contador.classList.toggle('danger', len > MAX - 10);
    anillo.style.strokeDashoffset = ANILLO * (1 - Math.min(len / MAX, 1));

    btn.disabled = publicando || input.value.trim() === '' || len > MAX;

    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 320) + 'px';
  }

  // ============= RENDER =============
  function skeleton() {
    return `
      <div class="skeleton">
        <div class="sk sk-avatar"></div>
        <div class="sk-cuerpo">
          <div class="sk sk-linea corta"></div>
          <div class="sk sk-linea"></div>
          <div class="sk sk-linea media"></div>
        </div>
      </div>`;
  }

  function vacioLibre() {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${ico('chat')}</div>
        <div class="empty-state-text">Nadie ha roto el hielo todavía</div>
        <div class="empty-state-subtext">Escribe arriba tu pregunta o tema y abre la conversación.</div>
      </div>`;
  }

  function errorEstado() {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${ico('alert')}</div>
        <div class="empty-state-text">No pudimos cargar la publicación</div>
        <div class="empty-state-subtext">Revisa tu conexión e inténtalo otra vez.</div>
        <button class="btn-reintentar" data-accion="reintentar">Reintentar</button>
      </div>`;
  }

  function setEstadoLateral(activo, nResp = 0) {
    const pill = $('estado-pill');
    pill.textContent = activo ? 'En curso' : 'Libre';
    pill.className = 'pill ' + (activo ? 'curso' : 'libre');

    $('stat-resp').textContent = nResp;
    $('stat-tiempo').textContent = activo && publicacion
      ? restanteCorto(new Date(publicacion.fecha_expiracion).getTime() - Date.now())
      : '—';
  }

  async function pintarPublicacion(pub) {
    const perfil = await obtenerDatosPerfil(pub.usuario_id);
    const ms = new Date(pub.fecha_expiracion).getTime() - Date.now();

    $('publicacionActiva').innerHTML = `
      <article class="post">
        <div class="post-header">
          <img src="${esc(perfil.foto)}" class="avatar" alt="" onerror="this.src='${FALLBACK}'">
          <div class="post-author-info">
            <span class="post-author-name">${esc(perfil.nombre)}</span>
            <span class="post-timestamp js-tiempo" data-ts="${esc(pub.fecha_publicacion)}">${esc(hace(pub.fecha_publicacion))}</span>
          </div>
        </div>
        <p class="post-content">${esc(pub.contenido)}</p>
        <div class="post-expires">
          <div class="post-expires-top">${ico('clock')}<span class="js-expira">Expira en ${esc(restante(ms))}</span></div>
          <div class="barra"><span class="js-barra" style="width:${porcentajeRestante(pub).toFixed(1)}%"></span></div>
        </div>
      </article>`;
  }

  function pintarResponder() {
    const cont = $('responder');
    if (!usuarioPerfil) { cont.hidden = true; return; }

    // No re-pintar si ya existe (conserva el borrador)
    if (!cont.hidden && cont.querySelector('#respuesta')) return;

    cont.innerHTML = `
      <div class="reply-section">
        <div class="reply-composer">
          <img src="${esc(usuarioPerfil.foto)}" class="avatar sm" alt="" onerror="this.src='${FALLBACK}'">
          <div class="reply-input-wrapper">
            <textarea id="respuesta" rows="1" maxlength="${MAX}" placeholder="Escribe tu respuesta..."></textarea>
            <div class="reply-pie">
              <button id="btnResponder" class="btn-rojo" disabled>${ico('send')}<span>Responder</span></button>
            </div>
          </div>
        </div>
      </div>`;
    cont.hidden = false;
  }

  // ============= DATOS =============
  async function cargarPublicacion(silencioso = false) {
    const miCarga = ++cargaId;
    const publicar = $('publicar');
    const activaDiv = $('publicacionActiva');

    if (!silencioso) activaDiv.innerHTML = skeleton();

    const { data, error } = await supabase
      .from('romper_hielo')
      .select('*')
      .gte('fecha_expiracion', new Date().toISOString())
      .order('fecha_publicacion', { ascending: true })
      .limit(1);

    if (miCarga !== cargaId) return;

    if (error) {
      console.error(error);
      if (!silencioso) {
        publicar.hidden = true;
        activaDiv.innerHTML = errorEstado();
      } else {
        toast('No se pudo actualizar', 'error');
      }
      return;
    }

    if (data && data.length > 0) {
      publicacion = data[0];

      publicar.hidden = true;
      await pintarPublicacion(publicacion);
      if (miCarga !== cargaId) return;

      pintarResponder();
      setEstadoLateral(true, 0);
      cargarRespuestas();
    } else {
      publicacion = null;
      publicar.hidden = false;
      activaDiv.innerHTML = vacioLibre();
      $('responder').hidden = true;
      $('responder').innerHTML = '';
      $('respuestas').innerHTML = '';
      setEstadoLateral(false, 0);
      actualizarContador();
    }
  }

  async function cargarRespuestas() {
    if (!publicacion) return;
    const idPub = publicacion.id;
    const cont = $('respuestas');

    const { data: respuestas, error } = await supabase
      .from('respuestas_hielo')
      .select('*')
      .eq('hielo_id', idPub)
      .order('fecha_respuesta', { ascending: true });

    if (!publicacion || publicacion.id !== idPub) return;

    if (error) {
      console.error(error);
      cont.innerHTML = '<div class="empty-state compacto"><div class="empty-state-subtext">No se pudieron cargar las respuestas.</div></div>';
      return;
    }

    setEstadoLateral(true, respuestas?.length || 0);

    if (!respuestas || respuestas.length === 0) {
      cont.innerHTML = `
        <div class="empty-state compacto">
          <div class="empty-state-icon">${ico('chat')}</div>
          <div class="empty-state-text">Sin respuestas aún</div>
          <div class="empty-state-subtext">Sé la primera persona en responder.</div>
        </div>`;
      return;
    }

    // Perfiles en paralelo
    const ids = [...new Set(respuestas.map(r => r.usuario_id))];
    await Promise.all(ids.map(obtenerDatosPerfil));

    if (!publicacion || publicacion.id !== idPub) return;

    cont.innerHTML = `
      <div class="responses-title">${respuestas.length} ${respuestas.length === 1 ? 'respuesta' : 'respuestas'}</div>
      ${respuestas.map(r => {
        const p = perfilCache.get(r.usuario_id) || { nombre: 'Anónimo', foto: FALLBACK };
        return `
          <div class="response-item">
            <img src="${esc(p.foto)}" class="avatar sm" alt="" onerror="this.src='${FALLBACK}'">
            <div class="response-content">
              <span class="response-author">${esc(p.nombre)}</span><span class="response-time js-tiempo" data-ts="${esc(r.fecha_respuesta)}">${esc(hace(r.fecha_respuesta))}</span>
              <div class="response-text">${esc(r.respuesta)}</div>
            </div>
          </div>`;
      }).join('')}`;
  }

  // ============= PUBLICAR =============
  async function publicarHielo() {
    const input = $('contenido');
    const btn = $('btnPublicar');
    if (!input || publicando || !usuarioId) return;

    const texto = input.value.trim();
    if (!texto) return toast('Escribe algo para compartir', 'error');
    if (texto.length > MAX) return toast(`Máximo ${MAX} caracteres`, 'error');

    publicando = true;
    btn.disabled = true;
    const label = btn.querySelector('span');
    label.textContent = 'Publicando...';

    try {
      const { data: existente } = await supabase
        .from('romper_hielo')
        .select('id')
        .gte('fecha_expiracion', new Date().toISOString());

      if (existente && existente.length > 0) {
        toast('Alguien acaba de publicar. Espera su turno.', 'info');
        input.value = '';
        cargarPublicacion();
        return;
      }

      const expira = new Date();
      expira.setHours(expira.getHours() + 24);

      const { error } = await supabase.from('romper_hielo').insert([{
        usuario_id: usuarioId,
        contenido: texto,
        fecha_expiracion: expira.toISOString()
      }]);

      if (error) throw error;

      input.value = '';
      toast('Publicado. ¡Se rompió el hielo!', 'ok');
      cargarPublicacion();

    } catch (e) {
      console.error(e);
      toast('Error al publicar. Inténtalo de nuevo', 'error');
    } finally {
      publicando = false;
      label.textContent = 'Publicar';
      actualizarContador();
    }
  }

  // ============= RESPONDER =============
  async function responder() {
    const ta = $('respuesta');
    const btn = $('btnResponder');
    if (!ta || !btn || !publicacion || respondiendo || !usuarioId) return;

    const txt = ta.value.trim();
    if (!txt) return toast('Escribe una respuesta', 'error');

    respondiendo = true;
    btn.disabled = true;
    const label = btn.querySelector('span');
    label.textContent = 'Enviando...';

    const { error } = await supabase.from('respuestas_hielo').insert([{
      hielo_id: publicacion.id,
      usuario_id: usuarioId,
      respuesta: txt
    }]);

    respondiendo = false;
    label.textContent = 'Responder';

    if (error) {
      console.error(error);
      toast('Error al responder. Inténtalo de nuevo', 'error');
      btn.disabled = false;
      return;
    }

    ta.value = '';
    ta.style.height = 'auto';
    toast('Respuesta enviada', 'ok');
    cargarRespuestas();
  }

  // ============= TIEMPOS EN VIVO =============
  function actualizarTiempos() {
    document.querySelectorAll('.js-tiempo').forEach(el => {
      el.textContent = hace(el.dataset.ts);
    });

    if (!publicacion) return;

    const ms = new Date(publicacion.fecha_expiracion).getTime() - Date.now();
    if (ms <= 0) {
      cargarPublicacion(true); // expiró: pasar a estado libre
      return;
    }

    const exp = document.querySelector('.js-expira');
    if (exp) exp.textContent = `Expira en ${restante(ms)}`;
    const barra = document.querySelector('.js-barra');
    if (barra) barra.style.width = porcentajeRestante(publicacion).toFixed(1) + '%';
    $('stat-tiempo').textContent = restanteCorto(ms);
  }

  // ============= EVENTOS =============
  function configurarEventos() {
    const input = $('contenido');
    const btnPublicar = $('btnPublicar');

    btnPublicar.addEventListener('click', publicarHielo);

    input.addEventListener('input', actualizarContador);
    input.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !btnPublicar.disabled) {
        e.preventDefault();
        publicarHielo();
      }
    });

    // Ideas rápidas
    document.querySelectorAll('.chip-idea').forEach(chip => {
      chip.addEventListener('click', () => {
        input.value = chip.dataset.texto;
        actualizarContador();
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
    });

    // Delegación para el área de respuesta y reintentar
    document.querySelector('.feed-card').addEventListener('click', (e) => {
      const t = e.target.closest('#btnResponder, [data-accion="reintentar"]');
      if (!t) return;
      if (t.id === 'btnResponder') responder();
      else cargarPublicacion();
    });

    document.querySelector('.feed-card').addEventListener('input', (e) => {
      if (e.target.id !== 'respuesta') return;
      const ta = e.target;
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 200) + 'px';
      $('btnResponder').disabled = respondiendo || !ta.value.trim();
    });

    document.querySelector('.feed-card').addEventListener('keydown', (e) => {
      if (e.target.id === 'respuesta' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        responder();
      }
    });
  }

  // ============= INICIALIZACIÓN =============
  function inicializar() {
    configurarEventos();
    actualizarContador();
    setInterval(actualizarTiempos, 60000);
    validarSesion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  // API pública (por compatibilidad)
  window.HieloApp = {
    cargarPublicacion,
    cargarRespuestas
  };

})();