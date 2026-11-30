import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

// Encapsulado
(function () {
  'use strict';

  // ============================================================
  // CONFIGURACIÓN
  // ============================================================
  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ';

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  const TZ = 'America/Lima';

  const FACULTADES = [
    { nombre: 'Ciencias Empresariales',       icono: 'briefcase' },
    { nombre: 'Humanidades',                  icono: 'book' },
    { nombre: 'Ingeniería y Arquitectura',    icono: 'cpu' },
    { nombre: 'Derecho y Ciencias Políticas', icono: 'scale' },
    { nombre: 'Ciencias de la Salud',         icono: 'heart' }
  ];

  const COLORES_AUTOR = ['#53bdeb', '#e9a23b', '#ff7eb6', '#a78bfa', '#34d399', '#f87171', '#facc15', '#fb923c'];

  // Iconos SVG (consistentes en todos los dispositivos, reemplazan a los emojis)
  const ICONOS = {
    'briefcase': '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    'book': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    'cpu': '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
    'scale': '<path d="M12 3v18M5 21h14M5 7h14"/><path d="M5 7l-3 8a3 3 0 0 0 6 0zM19 7l-3 8a3 3 0 0 0 6 0z"/>',
    'heart': '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    'crown': '<path d="M3 18h18l-1.5-10-5 4L12 5l-2.5 7-5-4z"/>',
    'users': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    'user': '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    'x': '<path d="M18 6L6 18M6 6l12 12"/>',
    'more': '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    'chevron-down': '<path d="M6 9l6 6 6-6"/>',
    'image': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    'send': '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
    'message': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    'logout': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    'alert': '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>'
  };

  const svg = (nombre, size = 20) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONOS[nombre] || ''}</svg>`;

  // ============================================================
  // ESTADO
  // ============================================================
  let usuarioId = null;
  let grupoActualId = null;
  let facultadActual = null;
  let canalRealtime = null;

  let gruposCargados = [];     // grupos de la facultad actual, ya enriquecidos
  let filtro = 'todos';        // todos | mios | disponibles
  let busqueda = '';

  let chatToken = 0;           // invalida respuestas viejas al cambiar/cerrar chat
  let ultimoMsg = null;        // para agrupar mensajes y separar por día
  const idsMsg = new Set();    // evita duplicados entre historial y realtime
  const cachePerfiles = new Map();
  let chatEsAdmin = false;
  let archivoPendiente = null;
  let urlPreview = null;
  let enviando = false;
  let focoPrevio = null;

  const $ = (id) => document.getElementById(id);
  const esMovil = () => window.matchMedia('(max-width: 768px)').matches;
  const tienePuntero = () => window.matchMedia('(pointer: fine)').matches;

  // ============================================================
  // UTILIDADES
  // ============================================================
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function normalizar(s) {
    return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // Siempre hora de Lima, formato único "03:23 p. m."
  // (antes se restaban 5h a mano Y además toLocaleTimeString ya convertía a hora local: se restaba dos veces)
  const fmtHora = (f) => new Date(f).toLocaleTimeString('es-PE', {
    hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ
  });

  const fmtFecha = (f) => new Date(f).toLocaleDateString('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ
  });

  const claveDia = (f) => new Date(f).toLocaleDateString('en-CA', { timeZone: TZ });

  function etiquetaDia(f) {
    const k = claveDia(f);
    if (k === claveDia(Date.now())) return 'Hoy';
    if (k === claveDia(Date.now() - 86400000)) return 'Ayer';
    return fmtFecha(f);
  }

  function colorAutor(id) {
    let h = 0;
    const s = String(id ?? '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return COLORES_AUTOR[h % COLORES_AUTOR.length];
  }

  function toast(texto, tipo = 'info') {
    const zona = $('toast-zona');
    const t = document.createElement('div');
    t.className = `toast ${tipo}`;
    t.textContent = texto;
    zona.appendChild(t);
    setTimeout(() => t.remove(), 3800);
  }

  function aplicarIconos() {
    document.querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = svg(el.dataset.icon, Number(el.dataset.size) || 20);
    });
  }

  async function obtenerPerfiles(ids) {
    const faltan = [...new Set(ids.filter(Boolean))].filter(id => !cachePerfiles.has(id));
    if (faltan.length) {
      const { data } = await supabase.from('perfil').select('id, nombre, foto').in('id', faltan);
      (data || []).forEach(p => cachePerfiles.set(p.id, p));
      faltan.forEach(id => { if (!cachePerfiles.has(id)) cachePerfiles.set(id, { id, nombre: null, foto: null }); });
    }
  }

  // ============================================================
  // 1. SESIÓN
  // ============================================================
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = '../login.html';
      return;
    }
    usuarioId = session.user.id;
    cargarMisGrupos();
  }

  // ============================================================
  // 2. FACULTADES (sidebar en escritorio, chips en móvil)
  // ============================================================
  function renderFacultades() {
    ['lista-facultades', 'chips-facultades'].forEach(idCont => {
      const cont = $(idCont);
      cont.innerHTML = '';
      FACULTADES.forEach(f => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.facultad = f.nombre;
        b.setAttribute('aria-pressed', 'false');
        b.innerHTML = `${svg(f.icono, 20)}<span>${esc(f.nombre)}</span>`;
        b.addEventListener('click', () => seleccionarFacultad(f.nombre));
        cont.appendChild(b);
      });
    });

    // Opciones del modal "Crear grupo"
    const sel = $('facultad-select');
    FACULTADES.forEach(f => {
      const o = document.createElement('option');
      o.value = f.nombre;
      o.textContent = f.nombre;
      sel.appendChild(o);
    });
  }

  function seleccionarFacultad(nombre) {
    document.querySelectorAll('[data-facultad]').forEach(b => {
      const activa = b.dataset.facultad === nombre;
      b.classList.toggle('activa', activa);
      b.setAttribute('aria-pressed', String(activa));
    });

    $('subtitulo').textContent = nombre;
    document.querySelector('#chips-facultades .activa')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });

    // Reinicia búsqueda y filtro al cambiar de facultad
    filtro = 'todos';
    busqueda = '';
    $('buscador').value = '';
    document.querySelectorAll('[data-filtro]').forEach(b => b.classList.toggle('activo', b.dataset.filtro === 'todos'));

    cargarGrupos(nombre);
  }

  // ============================================================
  // 3. MENÚ LATERAL (drawer en móvil)
  // ============================================================
  function abrirMenu() {
    const menu = $('menu-lateral');
    cargarMisGrupos();
    menu.classList.add('abierto');
    $('overlay').classList.add('visible');
    $('btn-menu').setAttribute('aria-expanded', 'true');
  }

  function cerrarMenu() {
    $('menu-lateral').classList.remove('abierto');
    $('overlay').classList.remove('visible');
    $('btn-menu').setAttribute('aria-expanded', 'false');
  }

  function configurarMenu() {
    $('btn-menu').addEventListener('click', () => {
      $('menu-lateral').classList.contains('abierto') ? cerrarMenu() : abrirMenu();
    });
    $('btn-cerrar-menu').addEventListener('click', cerrarMenu);
    $('overlay').addEventListener('click', cerrarMenu);

    // Si se rota/agranda la pantalla, cerramos el drawer
    window.matchMedia('(max-width: 768px)').addEventListener('change', cerrarMenu);
  }

  // ============================================================
  // 4. MIS GRUPOS
  // ============================================================
  function skeletonMisGrupos() {
    $('mis-grupos').innerHTML = '<div class="sk-linea"></div><div class="sk-linea"></div><div class="sk-linea"></div>';
  }

  async function cargarMisGrupos() {
    const lista = $('mis-grupos');
    if (!lista || !usuarioId) return;

    skeletonMisGrupos();

    try {
      const [{ data: creados }, { data: unidos }] = await Promise.all([
        supabase.from('grupos_estudio').select('id, titulo').eq('creado_por', usuarioId),
        supabase.from('participantes_grupo')
          .select('grupo_id, grupos_estudio ( id, titulo )')
          .eq('usuario_id', usuarioId)
      ]);

      const gruposMap = new Map();
      creados?.forEach(g => gruposMap.set(g.id, { id: g.id, titulo: g.titulo, admin: true }));
      unidos?.forEach(item => {
        const g = item.grupos_estudio;
        if (g && !gruposMap.has(g.id)) gruposMap.set(g.id, { id: g.id, titulo: g.titulo, admin: false });
      });

      lista.innerHTML = '';

      if (gruposMap.size === 0) {
        lista.innerHTML = '<p>Aún no estás en ningún grupo.<br>Elige una facultad y únete a uno.</p>';
        return;
      }

      gruposMap.forEach(grupo => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `mi-grupo ${grupo.admin ? 'boton-creado' : 'boton-unido'}`;
        btn.title = `${grupo.titulo} (${grupo.admin ? 'Admin' : 'Miembro'})`;
        btn.innerHTML = `
          ${svg(grupo.admin ? 'crown' : 'users', 18)}
          <span class="mi-grupo-nombre">${esc(grupo.titulo)}</span>
          <span class="rol">${grupo.admin ? 'Admin' : 'Miembro'}</span>`;
        btn.addEventListener('click', () => {
          cerrarMenu();
          abrirModalChat(grupo.id, grupo.titulo);
        });
        lista.appendChild(btn);
      });

    } catch (error) {
      console.error('Error mis grupos:', error);
      lista.innerHTML = '<p style="color:#fca5a5;">No se pudieron cargar tus grupos.</p>';
    }
  }

  // ============================================================
  // 5. LISTAR Y CREAR GRUPOS
  // ============================================================
  function estadoVacio(icono, titulo, texto, accion) {
    const div = $('grupos-lista');
    div.innerHTML = `
      <div class="estado-vacio">
        <div class="estado-icono">${svg(icono, 36)}</div>
        <h3>${esc(titulo)}</h3>
        <p>${esc(texto)}</p>
      </div>`;

    if (accion) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'boton-crear-grupo';
      b.style.position = 'static'; // en móvil el botón normal no es flotante
      b.style.minHeight = '44px';
      b.style.borderRadius = '10px';
      b.textContent = accion.texto;
      b.addEventListener('click', accion.fn);
      div.firstElementChild.appendChild(b);
    }
  }

  function skeletonGrupos() {
    $('grupos-lista').innerHTML = Array.from({ length: 4 }, () => '<div class="grupo skeleton"></div>').join('');
  }

  async function cargarGrupos(facu) {
    facultadActual = facu;
    $('barra-herramientas').hidden = false;
    skeletonGrupos();

    const { data: grupos, error } = await supabase
      .from('grupos_estudio')
      .select('*')
      .eq('facultad', facu)
      .order('fecha_creacion', { ascending: false });

    if (facu !== facultadActual) return; // cambió de facultad mientras cargaba

    if (error) {
      console.error(error);
      gruposCargados = [];
      estadoVacio('alert', 'No se pudieron cargar los grupos', 'Revisa tu conexión e inténtalo de nuevo.',
        { texto: 'Reintentar', fn: () => cargarGrupos(facu) });
      return;
    }

    const ids = grupos.map(g => g.id);
    const miembrosPorGrupo = new Map(); // grupo_id -> Set(usuario_id)
    grupos.forEach(g => miembrosPorGrupo.set(g.id, new Set(g.creado_por ? [g.creado_por] : [])));

    if (ids.length) {
      const [{ data: part }] = await Promise.all([
        supabase.from('participantes_grupo').select('grupo_id, usuario_id').in('grupo_id', ids),
        obtenerPerfiles(grupos.map(g => g.creado_por))
      ]);
      (part || []).forEach(p => miembrosPorGrupo.get(p.grupo_id)?.add(p.usuario_id));
    }

    if (facu !== facultadActual) return;

    gruposCargados = grupos.map(g => {
      const miembros = miembrosPorGrupo.get(g.id);
      const soyAdmin = g.creado_por === usuarioId;
      return {
        ...g,
        miembros,
        soyAdmin,
        tengoAcceso: soyAdmin || miembros.has(usuarioId),
        creador: cachePerfiles.get(g.creado_por)?.nombre || null
      };
    });

    renderGrupos();
  }

  function renderGrupos() {
    const div = $('grupos-lista');
    const q = normalizar(busqueda);

    if (!gruposCargados.length) {
      estadoVacio('users', 'Aún no hay grupos en esta facultad',
        'Crea el primero y comparte con tus compañeros.',
        { texto: 'Crear el primer grupo', fn: abrirModalCrear });
      return;
    }

    const lista = gruposCargados.filter(g => {
      if (filtro === 'mios' && !g.tengoAcceso) return false;
      if (filtro === 'disponibles' && g.tengoAcceso) return false;
      if (q && !normalizar(`${g.titulo} ${g.descripcion || ''} ${g.creador || ''}`).includes(q)) return false;
      return true;
    });

    if (!lista.length) {
      estadoVacio('search', 'Sin resultados', 'Prueba con otra búsqueda o cambia el filtro.');
      return;
    }

    div.innerHTML = '';

    lista.forEach(g => {
      const n = g.miembros.size;
      const card = document.createElement('article');
      card.className = 'grupo';
      card.innerHTML = `
        <div class="grupo-top">
          <h3>${esc(g.titulo)}</h3>
          ${g.soyAdmin
            ? `<span class="badge-rol admin">${svg('crown', 12)}Admin</span>`
            : g.tengoAcceso ? `<span class="badge-rol miembro">Miembro</span>` : ''}
        </div>
        <p>${esc(g.descripcion || 'Sin descripción')}</p>
        <div class="grupo-meta">
          <span>${svg('users', 16)}${n} ${n === 1 ? 'miembro' : 'miembros'}</span>
          <span>${svg('user', 16)}<span class="creador-nombre">${esc(g.creador || 'Anónimo')}</span></span>
        </div>`;

      const pie = document.createElement('div');
      pie.className = 'grupo-pie';
      pie.innerHTML = `<small>Creado: ${esc(fmtFecha(g.fecha_creacion))}</small>`;

      const boton = document.createElement('button');
      boton.type = 'button';

      if (g.tengoAcceso) {
        boton.className = 'btn-chat';
        boton.textContent = 'Ir al chat';
        boton.addEventListener('click', () => abrirModalChat(g.id, g.titulo));
      } else {
        boton.className = 'btn-unir';
        boton.textContent = 'Unirse al grupo';
        boton.addEventListener('click', async () => {
          boton.disabled = true;
          boton.textContent = 'Uniéndote...';
          const { error: errUnir } = await supabase
            .from('participantes_grupo')
            .insert({ grupo_id: g.id, usuario_id: usuarioId });

          // 23505 = ya eras miembro: lo tratamos como éxito
          if (errUnir && errUnir.code !== '23505') {
            boton.disabled = false;
            boton.textContent = 'Unirse al grupo';
            return toast('No se pudo unir: ' + errUnir.message, 'error');
          }

          g.miembros.add(usuarioId);
          g.tengoAcceso = true;
          toast(`Te uniste a "${g.titulo}"`, 'ok');
          renderGrupos();
          cargarMisGrupos();
        });
      }

      pie.appendChild(boton);
      card.appendChild(pie);
      div.appendChild(card);
    });
  }

  function configurarBusqueda() {
    let timer;
    $('buscador').addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => { busqueda = e.target.value; renderGrupos(); }, 150);
    });

    document.querySelectorAll('[data-filtro]').forEach(btn => {
      btn.addEventListener('click', () => {
        filtro = btn.dataset.filtro;
        document.querySelectorAll('[data-filtro]').forEach(b => b.classList.toggle('activo', b === btn));
        renderGrupos();
      });
    });
  }

  // ----- Modal crear grupo -----
  function abrirModalCrear() {
    focoPrevio = document.activeElement;
    $('error-crear').textContent = '';
    $('facultad-select').value = facultadActual || '';
    $('modal-grupo').classList.add('abierto');
    if (!esMovil()) $('titulo').focus();
  }

  function cerrarModalCrear() {
    $('modal-grupo').classList.remove('abierto');
    focoPrevio?.focus?.();
  }

  function configurarGrupos() {
    const modalGrupo = $('modal-grupo');
    const inpTitulo = $('titulo');
    const inpDesc = $('descripcion');
    const btnCrear = $('crear-grupo');
    const errorEl = $('error-crear');

    $('btn-abrir-formulario').addEventListener('click', abrirModalCrear);
    $('cerrar-modal-grupo').addEventListener('click', cerrarModalCrear);
    modalGrupo.addEventListener('click', (e) => { if (e.target === modalGrupo) cerrarModalCrear(); });

    inpTitulo.addEventListener('input', () => { $('cont-titulo').textContent = `${inpTitulo.value.length}/80`; });
    inpDesc.addEventListener('input', () => { $('cont-desc').textContent = `${inpDesc.value.length}/300`; });

    const mostrarError = (msg) => { errorEl.textContent = msg; };

    btnCrear.addEventListener('click', async () => {
      const titulo = inpTitulo.value.trim();
      const descripcion = inpDesc.value.trim();
      const facultad = $('facultad-select').value;

      mostrarError('');
      if (titulo.length < 3) return mostrarError('Escribe un título de al menos 3 caracteres.');
      if (!facultad) return mostrarError('Selecciona una facultad.');

      btnCrear.disabled = true;
      btnCrear.textContent = 'Creando...';

      try {
        // Nombre único por facultad (sin distinguir mayúsculas ni tildes)
        const { data: existentes, error: errCheck } = await supabase
          .from('grupos_estudio').select('titulo').eq('facultad', facultad);
        if (errCheck) throw errCheck;

        if ((existentes || []).some(x => normalizar(x.titulo) === normalizar(titulo))) {
          return mostrarError('Ya existe un grupo con ese nombre en esta facultad. Usa otro nombre o únete al existente.');
        }

        const { error } = await supabase.from('grupos_estudio').insert([{
          titulo, descripcion, facultad, creado_por: usuarioId
        }]);
        if (error) throw error;

        toast(`Grupo "${titulo}" creado`, 'ok');
        inpTitulo.value = '';
        inpDesc.value = '';
        $('cont-titulo').textContent = '0/80';
        $('cont-desc').textContent = '0/300';
        cerrarModalCrear();
        cargarMisGrupos();

        if (facultadActual === facultad) cargarGrupos(facultad);
        else seleccionarFacultad(facultad);

      } catch (e) {
        console.error(e);
        mostrarError('No se pudo crear el grupo: ' + (e.message || 'error desconocido'));
      } finally {
        btnCrear.disabled = false;
        btnCrear.textContent = 'Crear grupo';
      }
    });
  }

  // ============================================================
  // 6. CHAT
  // ============================================================
  async function abrirModalChat(grupoId, titulo) {
    focoPrevio = document.activeElement;
    grupoActualId = grupoId;
    ultimoMsg = null;
    idsMsg.clear();
    const token = ++chatToken;

    $('chat-titulo').textContent = titulo || 'Chat del grupo';
    $('chat-miembros').textContent = '';
    $('chat-info').hidden = true;
    $('chat-menu').hidden = true;
    $('chat-salir').hidden = true;
    $('btn-ir-abajo').hidden = true;
    limpiarAdjunto();
    $('mensaje-input').value = '';
    autoajustarTextarea();

    $('modal-chat').classList.add('abierto');
    document.body.classList.add('no-scroll');
    ajustarViewport();

    cargarInfoGrupo(grupoId, token); // en paralelo, no bloquea los mensajes
    await cargarMensajesGrupo(token);
    if (token !== chatToken) return;
    iniciarRealtimeGrupo();

    if (tienePuntero()) $('mensaje-input').focus();
  }

  function cerrarModalChat() {
    if (!$('modal-chat').classList.contains('abierto')) return;
    chatToken++;
    $('modal-chat').classList.remove('abierto');
    document.body.classList.remove('no-scroll');
    grupoActualId = null;
    limpiarAdjunto();
    if (canalRealtime) {
      supabase.removeChannel(canalRealtime);
      canalRealtime = null;
    }
    ajustarViewport();
    focoPrevio?.focus?.();
  }

  async function cargarInfoGrupo(id, token) {
    const { data: g } = await supabase
      .from('grupos_estudio')
      .select('titulo, descripcion, creado_por, fecha_creacion, facultad')
      .eq('id', id)
      .single();
    if (token !== chatToken || !g) return;

    const [{ data: part }] = await Promise.all([
      supabase.from('participantes_grupo').select('usuario_id').eq('grupo_id', id),
      obtenerPerfiles([g.creado_por])
    ]);
    if (token !== chatToken) return;

    const miembros = new Set((part || []).map(p => p.usuario_id));
    if (g.creado_por) miembros.add(g.creado_por);
    chatEsAdmin = g.creado_por === usuarioId;

    $('chat-miembros').textContent = `${miembros.size} ${miembros.size === 1 ? 'miembro' : 'miembros'}`;
    $('chat-salir').hidden = chatEsAdmin || !miembros.has(usuarioId);

    const creador = cachePerfiles.get(g.creado_por)?.nombre || 'Anónimo';
    $('chat-info').innerHTML = `
      <p>${esc(g.descripcion || 'Este grupo no tiene descripción.')}</p>
      <p>${esc(g.facultad)} · Creado por ${esc(creador)} el ${esc(fmtFecha(g.fecha_creacion))}</p>`;
  }

  function iniciarRealtimeGrupo() {
    if (canalRealtime) supabase.removeChannel(canalRealtime);

    canalRealtime = supabase.channel(`grupo-${grupoActualId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensajes_grupo', filter: `grupo_id=eq.${grupoActualId}` },
        async (payload) => {
          const msg = payload.new;
          const token = chatToken;
          await obtenerPerfiles([msg.usuario_id]);
          if (token !== chatToken || !grupoActualId) return;

          const divChat = $('chat-mensajes');
          const cercaDelFondo = divChat.scrollHeight - divChat.scrollTop - divChat.clientHeight < 160;

          divChat.querySelector('.chat-vacio')?.remove();
          renderMensaje(msg, divChat);

          if (cercaDelFondo || msg.usuario_id === usuarioId) scrollAbajo();
          else $('btn-ir-abajo').hidden = false;
        }
      )
      .subscribe();
  }

  async function cargarMensajesGrupo(token) {
    const divChat = $('chat-mensajes');
    const gid = grupoActualId;
    divChat.innerHTML = '<div class="chat-vacio">Cargando mensajes...</div>';

    // Los 50 MÁS RECIENTES (antes traía los 50 más antiguos) y luego se invierten
    const { data, error } = await supabase
      .from('mensajes_grupo')
      .select('*')
      .eq('grupo_id', gid)
      .order('fecha_envio', { ascending: false })
      .limit(50);

    if (token !== chatToken) return;
    divChat.innerHTML = '';

    if (error) {
      divChat.innerHTML = '<div class="chat-vacio">No se pudieron cargar los mensajes.</div>';
      return;
    }

    if (!data?.length) {
      divChat.innerHTML = '<div class="chat-vacio"><p style="margin:0">Aún no hay mensajes.</p><small>Sé el primero en escribir.</small></div>';
      return;
    }

    const mensajes = data.reverse();
    await obtenerPerfiles(mensajes.map(m => m.usuario_id));
    if (token !== chatToken) return;

    mensajes.forEach(m => renderMensaje(m, divChat));
    scrollAbajo(false);
  }

  function renderMensaje(m, contenedor) {
    if (m.id != null) {
      if (idsMsg.has(m.id)) return;
      idsMsg.add(m.id);
    }

    const fecha = new Date(m.fecha_envio);
    const dia = claveDia(fecha);

    // Separador de fecha
    if (!ultimoMsg || ultimoMsg.dia !== dia) {
      contenedor.insertAdjacentHTML('beforeend',
        `<div class="sep-fecha"><span>${esc(etiquetaDia(fecha))}</span></div>`);
      ultimoMsg = null;
    }

    const esMio = m.usuario_id === usuarioId;
    const agrupado = !!ultimoMsg
      && ultimoMsg.usuario === m.usuario_id
      && (fecha - ultimoMsg.ts) < 5 * 60 * 1000;

    const perfil = cachePerfiles.get(m.usuario_id) || {};
    const nombre = esc(perfil.nombre || 'Anónimo');
    const foto = esc(perfil.foto || '../images/anonimo.jpeg');

    let contenido = '';
    if (m.fotogrupo) {
      contenido += `<img src="${esc(m.fotogrupo)}" data-full="${esc(m.fotogrupo)}" class="img-fluid-chat" alt="Imagen enviada por ${nombre}" loading="lazy">`;
    }
    if (m.mensaje) {
      contenido += `<span class="msg-texto">${esc(m.mensaje)}</span>`;
    }

    let avatar = '';
    if (!esMio) {
      avatar = agrupado
        ? '<span class="msg-avatar vacio"></span>'
        : `<img class="msg-avatar" src="${foto}" alt="" loading="lazy" onerror="this.onerror=null;this.src='../images/anonimo.jpeg'">`;
    }

    const autor = (!esMio && !agrupado)
      ? `<span class="msg-autor" style="color:${colorAutor(m.usuario_id)}">${nombre}</span>`
      : '';

    contenedor.insertAdjacentHTML('beforeend', `
      <div class="msg-row ${esMio ? 'mio' : 'otro'}${agrupado ? ' agrupado' : ''}">
        ${avatar}
        <div class="burbuja${m.fotogrupo ? ' con-imagen' : ''}">
          ${autor}
          ${contenido}
          <span class="msg-hora">${esc(fmtHora(fecha))}</span>
        </div>
      </div>`);

    ultimoMsg = { usuario: m.usuario_id, ts: fecha.getTime(), dia };
  }

  function scrollAbajo(suave = true) {
    const div = $('chat-mensajes');
    div.scrollTo({ top: div.scrollHeight, behavior: suave ? 'smooth' : 'auto' });
    $('btn-ir-abajo').hidden = true;
  }

  // ============================================================
  // 7. ENVIAR MENSAJE / IMAGEN
  // ============================================================
  function autoajustarTextarea() {
    const t = $('mensaje-input');
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight, 120) + 'px';
  }

  function limpiarAdjunto() {
    if (urlPreview) URL.revokeObjectURL(urlPreview);
    urlPreview = null;
    archivoPendiente = null;
    $('foto-grupo-input').value = '';
    const prev = $('preview-foto-grupo');
    prev.hidden = true;
    prev.innerHTML = '';
  }

  // Reduce el peso de la imagen antes de subirla (máx. 1280px, JPEG 82%)
  async function comprimirImagen(file, max = 1280, calidad = 0.82) {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
    try {
      const bmp = await createImageBitmap(file);
      const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * escala);
      canvas.height = Math.round(bmp.height * escala);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close?.();
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', calidad));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch {
      return file;
    }
  }

  async function enviarMensaje() {
    if (enviando) return;
    const textarea = $('mensaje-input');
    const btnEnviar = $('enviar-mensaje');
    const txt = textarea.value.trim();
    if (!txt && !archivoPendiente) return;

    enviando = true;
    btnEnviar.disabled = true;

    try {
      let url = null;

      if (archivoPendiente) {
        const file = await comprimirImagen(archivoPendiente);
        const nombreSeguro = file.name.replace(/[^\w.-]/g, '_');
        const path = `grupos/${grupoActualId}/${Date.now()}_${nombreSeguro}`;
        const { error } = await supabase.storage.from('fotos-grupo').upload(path, file);
        if (error) throw error;
        url = supabase.storage.from('fotos-grupo').getPublicUrl(path).data.publicUrl;
      }

      const { error: errInsert } = await supabase.from('mensajes_grupo').insert({
        grupo_id: grupoActualId,
        usuario_id: usuarioId,
        mensaje: txt || null,
        fotogrupo: url
      });
      if (errInsert) throw errInsert;

      textarea.value = '';
      autoajustarTextarea();
      limpiarAdjunto();
      scrollAbajo();

    } catch (e) {
      console.error(e);
      toast('No se pudo enviar el mensaje. Inténtalo otra vez.', 'error');
    } finally {
      enviando = false;
      btnEnviar.disabled = false;
      // En móvil no re-enfocamos a la fuerza para no cerrar/abrir el teclado
      if (tienePuntero()) textarea.focus();
    }
  }

  function configurarChat() {
    const textarea = $('mensaje-input');
    const btnEnviar = $('enviar-mensaje');
    const fotoInput = $('foto-grupo-input');
    const divChat = $('chat-mensajes');
    const modalChat = $('modal-chat');

    btnEnviar.addEventListener('click', enviarMensaje);
    // Evita que el botón le quite el foco al textarea (el teclado móvil no se cierra)
    btnEnviar.addEventListener('mousedown', (e) => e.preventDefault());

    textarea.addEventListener('input', autoajustarTextarea);
    textarea.addEventListener('keydown', (e) => {
      // En escritorio Enter envía (Shift+Enter = salto de línea). En móvil Enter siempre es salto de línea.
      if (e.key === 'Enter' && !e.shiftKey && tienePuntero() && !e.isComposing) {
        e.preventDefault();
        enviarMensaje();
      }
    });

    // Adjuntar imagen con vista previa
    fotoInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        fotoInput.value = '';
        return toast('Solo se pueden enviar imágenes.', 'error');
      }
      limpiarAdjunto();
      archivoPendiente = file;
      urlPreview = URL.createObjectURL(file);

      const prev = $('preview-foto-grupo');
      prev.hidden = false;
      prev.innerHTML = `
        <img src="${urlPreview}" alt="Vista previa de la imagen a enviar">
        <span>${esc(file.name)}</span>
        <button type="button" class="btn-icono" id="quitar-foto" aria-label="Quitar imagen">${svg('x', 20)}</button>`;
      $('quitar-foto').addEventListener('click', limpiarAdjunto);
    });

    // Botón "ir al último mensaje"
    divChat.addEventListener('scroll', () => {
      const lejos = divChat.scrollHeight - divChat.scrollTop - divChat.clientHeight > 220;
      $('btn-ir-abajo').hidden = !lejos;
    }, { passive: true });
    $('btn-ir-abajo').addEventListener('click', () => scrollAbajo());

    // Abrir imagen ampliada (delegación de eventos)
    divChat.addEventListener('click', (e) => {
      const img = e.target.closest('.img-fluid-chat');
      if (img?.dataset.full) abrirModalImagen(img.dataset.full);
    });

    // Cerrar chat
    $('btn-cerrar-chat').addEventListener('click', cerrarModalChat);
    $('btn-atras-chat').addEventListener('click', cerrarModalChat);
    modalChat.addEventListener('click', (e) => { if (e.target === modalChat && !esMovil()) cerrarModalChat(); });

    // Menú del chat (info / salir)
    const menu = $('chat-menu');
    const btnMenu = $('btn-chat-menu');
    const cerrarMenuChat = () => { menu.hidden = true; btnMenu.setAttribute('aria-expanded', 'false'); };

    btnMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      btnMenu.setAttribute('aria-expanded', String(!menu.hidden));
    });
    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target)) cerrarMenuChat();
    });

    $('chat-ver-info').addEventListener('click', () => {
      $('chat-info').hidden = !$('chat-info').hidden;
      cerrarMenuChat();
    });

    $('chat-salir').addEventListener('click', async () => {
      cerrarMenuChat();
      if (chatEsAdmin) return;
      if (!confirm('¿Seguro que quieres salir de este grupo?')) return;

      const { error } = await supabase
        .from('participantes_grupo')
        .delete()
        .eq('grupo_id', grupoActualId)
        .eq('usuario_id', usuarioId);

      if (error) return toast('No se pudo salir del grupo: ' + error.message, 'error');

      toast('Saliste del grupo', 'ok');
      cerrarModalChat();
      cargarMisGrupos();
      if (facultadActual) cargarGrupos(facultadActual);
    });
  }

  // El teclado virtual en móvil: ajusta el chat a la altura realmente visible
  function ajustarViewport() {
    const modal = $('modal-chat');
    const vv = window.visualViewport;
    const activo = vv && esMovil() && modal.classList.contains('abierto');

    if (activo) {
      modal.style.bottom = 'auto';
      modal.style.top = vv.offsetTop + 'px';
      modal.style.height = vv.height + 'px';
      if (document.activeElement === $('mensaje-input')) scrollAbajo(false);
    } else {
      modal.style.top = '';
      modal.style.bottom = '';
      modal.style.height = '';
    }
  }

  // ============================================================
  // 8. VISOR DE IMAGEN
  // ============================================================
  function abrirModalImagen(src) {
    const visor = $('visor-imagen');
    $('img-visor-full').src = src;
    visor.classList.add('abierto');
    requestAnimationFrame(() => visor.classList.add('visible'));
  }

  function cerrarVisor() {
    const visor = $('visor-imagen');
    visor.classList.remove('visible');
    setTimeout(() => {
      visor.classList.remove('abierto');
      $('img-visor-full').src = '';
    }, 250);
  }

  function configurarVisor() {
    $('visor-imagen').addEventListener('click', cerrarVisor);
    $('cerrar-visor').addEventListener('click', (e) => { e.stopPropagation(); cerrarVisor(); });
  }

  // ============================================================
  // 9. TECLADO (Esc cierra lo que esté arriba)
  // ============================================================
  function configurarTeclado() {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;

      if ($('visor-imagen').classList.contains('abierto')) return cerrarVisor();
      if (!$('chat-menu').hidden) { $('chat-menu').hidden = true; return; }
      if ($('modal-chat').classList.contains('abierto')) return cerrarModalChat();
      if ($('modal-grupo').classList.contains('abierto')) return cerrarModalCrear();
      if ($('menu-lateral').classList.contains('abierto')) return cerrarMenu();
    });

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', ajustarViewport);
      window.visualViewport.addEventListener('scroll', ajustarViewport);
    }
    window.addEventListener('resize', ajustarViewport);
  }

  // ============================================================
  // INICIALIZACIÓN
  // ============================================================
  function inicializar() {
    aplicarIconos();
    renderFacultades();
    estadoVacio('book', 'Elige una facultad', 'Selecciona una facultad para ver los grupos de estudio disponibles.');
    configurarMenu();
    configurarGrupos();
    configurarBusqueda();
    configurarChat();
    configurarVisor();
    configurarTeclado();
    validarSesion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  // API pública
  window.GruposApp = {
    abrirModalImagen,
    abrirModalChat
  };

})();