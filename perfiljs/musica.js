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

  const GENEROS = [
    { clave: 'todas',     etiqueta: 'Todas' },
    { clave: 'Rock',      etiqueta: 'Rock' },
    { clave: 'Pop',       etiqueta: 'Pop' },
    { clave: 'Trance',    etiqueta: 'Trance' },
    { clave: 'Reggaeton', etiqueta: 'Reggaetón' },
    { clave: 'Otro',      etiqueta: 'Otro' },
    { clave: 'mis',       etiqueta: 'Mis canciones' }
  ];

  // Enlaces soportados
  const RE_YT = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/;
  const RE_YT_LISTA = /youtube\.com\/playlist\?(?:[^#]*&)?list=([\w-]+)/;
  const RE_SP = /open\.spotify\.com\/(?:[\w-]+\/)?(track|playlist|album|artist|episode|show)\/([\w\d]+)/;

  // ============================================================
  // ICONOS
  // ============================================================
  const ICONOS = {
    'like': '<path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572" />',
    'comment': '<path d="M4 21v-13a3 3 0 0 1 3 -3h10a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-9l-4 4" />',
    'trash': '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    'external': '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
    'chart': '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    'music': '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    'headphones': '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    'x': '<path d="M18 6L6 18M6 6l12 12"/>',
    'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
    'send': '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
    'alert': '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>'
  };

  const svg = (nombre, size = 20) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONOS[nombre] || ''}</svg>`;

  const iconPlayBig = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M7 6v12l10-6z"/></svg>`;
  const iconPlaySmall = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M7 6v12l10-6z"/></svg>`;

  // ============================================================
  // ESTADO
  // ============================================================
  let usuarioId = null;
  let cargaId = 0;                              // ignora respuestas viejas al cambiar de filtro
  let filtroActual = { tipo: 'todas', valor: null, etiqueta: 'Todas las canciones' };

  const datos = new Map();                      // id -> canción enriquecida
  const elementos = new Map();                  // id -> <article>
  const cachePerfiles = new Map();
  let ordenActual = 'recientes';
  let busqueda = '';

  let cancionSel = null;                        // canción cuyos comentarios se ven a la derecha
  let canalComentarios = null;
  let enviandoComentario = false;

  let playerActivo = null;                      // { cont, player }
  let ytApiPromise = null;

  let tokenPreview = 0;
  let enlaceBloqueado = false;
  let focoPrevio = null;

  const $ = (id) => document.getElementById(id);
  const esMovil = () => window.matchMedia('(max-width: 768px)').matches;
  const tienePuntero = () => window.matchMedia('(pointer: fine)').matches;
  const esMovilUA = () => /Android|iPhone|iPad/i.test(navigator.userAgent);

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

  function aplicarIconos() {
    document.querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = svg(el.dataset.icon, Number(el.dataset.size) || 20);
    });
  }

  function tiempoRelativo(fecha) {
    const ahora = new Date();
    const f = new Date(fecha);
    const minutos = Math.floor((ahora - f) / 60000);
    const horas = Math.floor(minutos / 60);
    const dias = Math.floor(horas / 24);

    if (minutos < 1) return 'Hace un momento';
    if (minutos < 60) return `Hace ${minutos} minuto${minutos > 1 ? 's' : ''}`;
    if (horas < 24) return `Hace ${horas} hora${horas > 1 ? 's' : ''}`;
    if (dias < 2) return `Hace ${dias} día${dias > 1 ? 's' : ''}`;

    const opciones = { day: 'numeric', month: 'short' };
    if (f.getFullYear() !== ahora.getFullYear()) opciones.year = 'numeric';
    return f.toLocaleDateString('es-PE', opciones);
  }

  // Avatar con inicial si no hay foto (antes quedaba un círculo vacío)
  function colorAvatar(id) {
    let h = 0;
    const s = String(id ?? '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return `hsl(${h % 360} 55% 38%)`;
  }

  function avatarHTML(perfil, id, clase) {
    const ini = (String(perfil?.nombre || '?').trim()[0] || '?').toUpperCase();
    const color = colorAvatar(id);
    if (perfil?.foto) {
      return `<img class="${clase}" src="${esc(perfil.foto)}" alt="" data-avatar data-ini="${esc(ini)}" data-color="${esc(color)}">`;
    }
    return `<span class="${clase} avatar-inicial" style="background:${esc(color)}" aria-hidden="true">${esc(ini)}</span>`;
  }

  // Si la foto falla al cargar, se reemplaza por la inicial
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (t instanceof HTMLImageElement && t.hasAttribute('data-avatar')) {
      const s = document.createElement('span');
      s.className = `${t.className} avatar-inicial`;
      s.style.background = t.dataset.color;
      s.textContent = t.dataset.ini;
      t.replaceWith(s);
    }
  }, true);

  async function obtenerPerfiles(ids) {
    const faltan = [...new Set(ids.filter(Boolean))].filter(id => !cachePerfiles.has(id));
    if (!faltan.length) return;
    const { data } = await supabase.from('perfil').select('id, nombre, foto').in('id', faltan);
    (data || []).forEach(p => cachePerfiles.set(p.id, p));
    faltan.forEach(id => { if (!cachePerfiles.has(id)) cachePerfiles.set(id, { id, nombre: null, foto: null }); });
  }

  // ============================================================
  // 1. SESIÓN
  // ============================================================
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      showError('Debes iniciar sesión para continuar');
      setTimeout(() => { window.location.href = '../login.html'; }, 2000);
      return;
    }
    usuarioId = session.user.id;

    cargarEstadisticas();
    cargarCanciones(filtroActual);
  }

  // ============================================================
  // 2. GÉNEROS (sidebar en escritorio, chips en pantallas chicas)
  // ============================================================
  function filtroDe(clave) {
    if (clave === 'todas') return { tipo: 'todas', valor: null, etiqueta: 'Todas las canciones' };
    if (clave === 'mis') return { tipo: 'mis_canciones', valor: null, etiqueta: 'Mis canciones' };
    const g = GENEROS.find(x => x.clave === clave);
    return { tipo: 'genero', valor: clave, etiqueta: g?.etiqueta || clave };
  }

  function renderGeneros() {
    ['lista-generos', 'chips-generos'].forEach(idCont => {
      const cont = $(idCont);
      cont.innerHTML = '';
      GENEROS.forEach(g => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.clave = g.clave;
        b.textContent = g.etiqueta;
        b.classList.toggle('activa', g.clave === 'todas');
        b.setAttribute('aria-pressed', String(g.clave === 'todas'));
        b.addEventListener('click', () => seleccionarGenero(g.clave));
        cont.appendChild(b);
      });
    });
  }

  function seleccionarGenero(clave) {
    document.querySelectorAll('[data-clave]').forEach(b => {
      const activa = b.dataset.clave === clave;
      b.classList.toggle('activa', activa);
      b.setAttribute('aria-pressed', String(activa));
    });
    document.querySelector('#chips-generos .activa')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });

    busqueda = '';
    $('buscador').value = '';
    cargarCanciones(filtroDe(clave));
  }

  // ============================================================
  // 3. DRAWER DE ESTADÍSTICAS (≤1100px)
  // ============================================================
  function abrirMenu() {
    $('menu-lateral').classList.add('abierto');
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
      if ($('menu-lateral').classList.contains('abierto')) { cerrarMenu(); return; }
      cargarEstadisticas();
      abrirMenu();
    });
    $('btn-cerrar-menu').addEventListener('click', cerrarMenu);
    $('overlay').addEventListener('click', cerrarMenu);
    window.matchMedia('(max-width: 1100px)').addEventListener('change', cerrarMenu);
  }

  // ============================================================
  // 4. REPRODUCTORES
  // ============================================================
  function ytInfo(link) {
    let m = link.match(RE_YT);
    if (m) return { tipo: 'video', id: m[1] };
    m = link.match(RE_YT_LISTA);
    if (m) return { tipo: 'lista', id: m[1] };
    return null;
  }

  function obtenerIframe(link, titulo) {
    if (!link || !/^https?:\/\//i.test(link)) {
      return `<p class="enlace-error">${svg('alert', 18)} Enlace no disponible</p>`;
    }

    const yt = ytInfo(link);
    if (yt) {
      const urlYT = yt.tipo === 'lista'
        ? `https://www.youtube.com/playlist?list=${yt.id}`
        : `https://www.youtube.com/watch?v=${yt.id}`;
      // Miniatura de lista: no existe por id de lista, usamos el logo
      const thumb = yt.tipo === 'lista'
        ? '../images/bondlymusica.png'
        : `https://img.youtube.com/vi/${yt.id}/hqdefault.jpg`;

      return `
        <div class="yt-wrap">
          <div class="yt-player" data-yt-id="${esc(yt.id)}" data-yt-tipo="${yt.tipo}" data-yt-url="${esc(urlYT)}">
            <button type="button" class="yt-thumb" aria-label="Reproducir ${esc(titulo)}">
              <img src="${esc(thumb)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='../images/bondlymusica.png'">
              <span class="yt-play">${iconPlayBig}</span>
            </button>
          </div>
          <div class="yt-logo">
            <img src="../images/bondlymusica.png" alt="Bondly Music" loading="lazy">
          </div>
        </div>
        <a class="enlace-ext" href="${esc(urlYT)}" target="_blank" rel="noopener noreferrer">${svg('external', 14)} Abrir en YouTube</a>`;
    }

    const sp = link.match(RE_SP);
    if (sp) {
      const tipo = sp[1];
      const id = sp[2];
      const spotifyUrl = `https://open.spotify.com/${tipo}/${id}`;

      if (esMovilUA()) {
        return `
          <div class="sp-card">
            <div class="sp-icono">${svg('headphones', 48)}</div>
            <p class="sp-titulo">Contenido de Spotify</p>
            <p class="sp-sub">Toca para escuchar en la app</p>
            <a class="btn-spotify" href="${spotifyUrl}" target="_blank" rel="noopener noreferrer">${iconPlaySmall} Abrir Spotify</a>
          </div>`;
      }

      return `
        <div class="sp-embed">
          <iframe src="https://open.spotify.com/embed/${tipo}/${id}?utm_source=generator" title="Spotify: ${esc(titulo)}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>
        </div>`;
    }

    return `<a class="enlace-externo" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${svg('music', 16)} Escuchar en enlace externo</a>`;
  }

  // ----- YouTube: reproductor dentro de la página (IFrame API) -----
  function cargarYTApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (!ytApiPromise) {
      ytApiPromise = new Promise((resolve, reject) => {
        const previo = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { previo?.(); resolve(); };
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.onerror = () => { ytApiPromise = null; reject(new Error('No se pudo cargar la API de YouTube')); };
        document.head.appendChild(s);
      });
    }
    return ytApiPromise;
  }

  // Devuelve el reproductor activo a su miniatura (solo suena uno a la vez)
  function detenerReproduccion() {
    if (!playerActivo) return;
    const { cont, player } = playerActivo;
    playerActivo = null;
    try { player?.destroy?.(); } catch { /* ya no existe */ }
    if (cont?.isConnected && cont._facade != null) cont.innerHTML = cont._facade;
  }

  function mostrarErrorYT(cont, mensaje) {
    if (!cont?.isConnected) return;
    cont.querySelector('.yt-error')?.remove();
    const div = document.createElement('div');
    div.className = 'yt-error';
    div.innerHTML = `
      <p>${esc(mensaje)}</p>
      <a class="enlace-ext" href="${esc(cont.dataset.ytUrl)}" target="_blank" rel="noopener noreferrer">${svg('external', 14)} Abrir en YouTube</a>`;
    cont.appendChild(div);
  }

  async function reproducirYT(cont) {
    if (playerActivo?.cont === cont) return;
    detenerReproduccion();

    const id = cont.dataset.ytId;
    const tipo = cont.dataset.ytTipo;

    cont._facade = cont.innerHTML;
    cont.innerHTML = '<div class="yt-host"><div></div></div><div class="yt-cargando">Cargando reproductor...</div>';
    playerActivo = { cont, player: null };

    try {
      await cargarYTApi();
    } catch {
      if (playerActivo?.cont === cont) playerActivo = null;
      cont.innerHTML = cont._facade;
      mostrarErrorYT(cont, 'No se pudo cargar el reproductor de YouTube. Revisa tu conexión o ábrelo en YouTube.');
      return;
    }

    // Si mientras tanto se eligió otra canción, no seguimos
    if (!cont.isConnected || playerActivo?.cont !== cont) return;

    const host = cont.querySelector('.yt-host > div');
    const opciones = {
      width: '100%',
      height: '100%',
      host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
      events: {
        onReady: (e) => {
          cont.querySelector('.yt-cargando')?.remove();
          try { e.target.playVideo(); } catch { /* el navegador puede pedir un toque más */ }
        },
        onError: (e) => {
          cont.querySelector('.yt-cargando')?.remove();
          const codigo = e.data;
          if (codigo === 100) mostrarErrorYT(cont, 'Este video ya no está disponible o es privado.');
          else if (codigo === 101 || codigo === 150 || codigo === 153) {
            mostrarErrorYT(cont, 'El dueño de este video no permite reproducirlo fuera de YouTube.');
          } else mostrarErrorYT(cont, 'No se pudo reproducir aquí.');
        }
      }
    };

    if (tipo === 'lista') {
      opciones.playerVars.listType = 'playlist';
      opciones.playerVars.list = id;
    } else {
      opciones.videoId = id;
    }

    try {
      playerActivo.player = new window.YT.Player(host, opciones);
    } catch (err) {
      console.error(err);
      cont.querySelector('.yt-cargando')?.remove();
      mostrarErrorYT(cont, 'No se pudo iniciar el reproductor.');
    }
  }

  // ============================================================
  // 5. CANCIONES
  // ============================================================
  function skeletonCanciones() {
    $('sin-resultados').hidden = true;
    $('musica-lista').innerHTML = Array.from({ length: 3 }, () => '<div class="cancion skeleton"></div>').join('');
  }

  function estadoVacio(titulo, texto, accion) {
    const cont = $('musica-lista');
    cont.innerHTML = `
      <div class="estado-vacio">
        <div class="estado-icono">${svg('music', 34)}</div>
        <h3>${esc(titulo)}</h3>
        <p>${esc(texto)}</p>
      </div>`;
    if (accion) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'boton-compartir';
      b.style.position = 'static';
      b.style.borderRadius = '10px';
      b.style.minHeight = '44px';
      b.textContent = accion.texto;
      b.addEventListener('click', accion.fn);
      cont.firstElementChild.appendChild(b);
    }
  }

  async function cargarCanciones(filtro) {
    filtroActual = filtro;
    const miCarga = ++cargaId;
    const contenedor = $('musica-lista');

    detenerReproduccion();
    $('subtitulo').textContent = filtro.etiqueta;
    skeletonCanciones();

    try {
      let query = supabase.from('musica').select('*').order('fecha_creacion', { ascending: false }).limit(50);
      if (filtro.tipo === 'genero') query = query.eq('genero', filtro.valor);
      else if (filtro.tipo === 'mis_canciones') query = query.eq('creado_por', usuarioId);

      const { data: canciones, error } = await query;
      if (error) throw error;
      if (miCarga !== cargaId) return;

      datos.clear();
      elementos.clear();

      if (!canciones.length) {
        $('sin-resultados').hidden = true;
        if (filtro.tipo === 'mis_canciones') {
          estadoVacio('Aún no has compartido canciones', 'Comparte tu primera canción con la comunidad.',
            { texto: 'Compartir una canción', fn: abrirModal });
        } else {
          estadoVacio('No hay canciones aquí todavía', 'Sé el primero en compartir una.',
            { texto: 'Compartir una canción', fn: abrirModal });
        }
        seleccionarCancion(null);
        return;
      }

      const cancionIds = canciones.map(c => c.id);

      const [likesUsuario, likesTotales, comentarios] = await Promise.all([
        supabase.from('likes_musica').select('musica_id').eq('usuario_id', usuarioId).in('musica_id', cancionIds),
        supabase.from('likes_musica').select('musica_id').in('musica_id', cancionIds),
        supabase.from('comentarios_musica').select('musica_id').in('musica_id', cancionIds),
        obtenerPerfiles(canciones.map(c => c.creado_por))
      ]);

      if (miCarga !== cargaId) return;

      const likesSet = new Set(likesUsuario.data?.map(l => l.musica_id) || []);
      const likesCount = {};
      likesTotales.data?.forEach(l => { likesCount[l.musica_id] = (likesCount[l.musica_id] || 0) + 1; });
      const comCount = {};
      comentarios.data?.forEach(c => { comCount[c.musica_id] = (comCount[c.musica_id] || 0) + 1; });

      canciones.forEach(c => {
        datos.set(c.id, {
          ...c,
          perfil: cachePerfiles.get(c.creado_por) || {},
          liked: likesSet.has(c.id),
          likes: likesCount[c.id] || 0,
          comentarios: comCount[c.id] || 0
        });
      });

      contenedor.innerHTML = '';
      canciones.forEach(c => {
        const el = crearTarjeta(datos.get(c.id));
        elementos.set(c.id, el);
        contenedor.appendChild(el);
      });

      const visibles = aplicarVista(true);

      // "Ver más" solo cuando el texto realmente se corta
      requestAnimationFrame(() => {
        contenedor.querySelectorAll('.texto-truncado').forEach(t => {
          if (t.scrollHeight > t.clientHeight + 1) {
            t.parentElement.querySelector('.btn-ver-mas').hidden = false;
          }
        });
      });

      // Selección: mantiene la actual si sigue en la lista; en escritorio elige la primera
      if (cancionSel && datos.has(cancionSel)) {
        marcarSeleccion();
      } else if (!esMovil() && visibles.length) {
        seleccionarCancion(visibles[0].id);
      } else {
        seleccionarCancion(null);
      }

    } catch (error) {
      console.error('Error cargando música:', error);
      if (miCarga !== cargaId) return;
      estadoVacio('No se pudo cargar la música', 'Revisa tu conexión e inténtalo de nuevo.',
        { texto: 'Reintentar', fn: () => cargarCanciones(filtroActual) });
      showError('Error al cargar la música');
    }
  }

  function crearTarjeta(c) {
    const perfil = c.perfil || {};
    const nombre = esc(perfil.nombre || 'Desconocido');
    const esMia = c.creado_por === usuarioId;

    const el = document.createElement('article');
    el.className = 'cancion';
    el.dataset.cancionId = c.id;

    el.innerHTML = `
      <div class="cancion-header">
        ${avatarHTML(perfil, c.creado_por, 'foto-perfil-cancion')}
        <div class="cancion-info-header">
          <h3>${nombre} <span class="tiempo">· ${esc(tiempoRelativo(c.fecha_creacion))}</span></h3>
          ${c.genero ? `<span class="chip-genero">${esc(c.genero === 'Reggaeton' ? 'Reggaetón' : c.genero)}</span>` : ''}
        </div>
        ${esMia ? `<button type="button" class="btn-eliminar" aria-label="Eliminar canción" title="Eliminar canción">${svg('trash', 18)}</button>` : ''}
      </div>

      <h4 class="cancion-titulo">${esc(c.titulo)}</h4>
      <div class="texto-contenido">
        <p class="texto-truncado">${esc(c.descripcion || 'Sin descripción')}</p>
        <button type="button" class="btn-ver-mas" hidden>Ver más</button>
      </div>

      ${obtenerIframe(c.enlace, c.titulo)}

      <div class="cancion-acciones">
        <button type="button" class="btn-like ${c.liked ? 'liked' : ''}" aria-pressed="${c.liked}" aria-label="Me gusta">
          ${svg('like', 16)} <span class="count-likes">${c.likes}</span>
        </button>
        <button type="button" class="btn-ver-comentarios" aria-label="Ver comentarios">
          ${svg('comment', 16)} <span>Comentarios (<span class="count-comentarios">${c.comentarios}</span>)</span>
        </button>
      </div>
    `;

    return el;
  }

  // Orden + búsqueda. El orden reubica las tarjetas; la búsqueda solo las oculta
  // (así no se reinicia un video que se está reproduciendo)
  function aplicarVista(reordenar = false) {
    const q = normalizar(busqueda);
    const orden = {
      recientes: (a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion),
      likes: (a, b) => b.likes - a.likes || new Date(b.fecha_creacion) - new Date(a.fecha_creacion),
      comentadas: (a, b) => b.comentarios - a.comentarios || new Date(b.fecha_creacion) - new Date(a.fecha_creacion)
    }[ordenActual];

    const arr = [...datos.values()].sort(orden);
    const contenedor = $('musica-lista');

    if (reordenar) arr.forEach(c => contenedor.appendChild(elementos.get(c.id)));

    const visibles = [];
    arr.forEach(c => {
      const texto = normalizar(`${c.titulo} ${c.perfil?.nombre || ''} ${c.descripcion || ''} ${c.genero || ''}`);
      const ok = !q || texto.includes(q);
      const el = elementos.get(c.id);
      if (el) el.hidden = !ok;
      if (ok) visibles.push(c);
    });

    $('sin-resultados').hidden = visibles.length > 0 || datos.size === 0;
    return visibles;
  }

  function configurarBusquedaYOrden() {
    let timer;
    $('buscador').addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => { busqueda = e.target.value; aplicarVista(false); }, 150);
    });

    $('orden').addEventListener('change', (e) => {
      ordenActual = e.target.value;
      detenerReproduccion();
      aplicarVista(true);
    });
  }

  // ----- Acciones de las tarjetas (delegación de eventos) -----
  function configurarAccionesTarjetas() {
    const contenedor = $('musica-lista');

    contenedor.addEventListener('click', (e) => {
      const card = e.target.closest('.cancion');
      if (!card) return;
      const id = card.dataset.cancionId;
      const btn = e.target.closest('button');

      if (btn?.classList.contains('yt-thumb')) return reproducirYT(btn.closest('.yt-player'));
      if (btn?.classList.contains('btn-like')) return toggleLike(btn, id);
      if (btn?.classList.contains('btn-eliminar')) return eliminarCancion(id);

      if (btn?.classList.contains('btn-ver-comentarios')) {
        seleccionarCancion(id);
        if (esMovil()) abrirPanelMovil();
        return;
      }

      if (btn?.classList.contains('btn-ver-mas')) {
        const truncado = btn.parentElement.querySelector('.texto-truncado');
        const expandido = truncado.classList.toggle('expandido');
        btn.textContent = expandido ? 'Ver menos' : 'Ver más';
        return;
      }

      // Clic en cualquier otra parte de la tarjeta: en escritorio selecciona la canción
      if (!esMovil() && !e.target.closest('a, button, iframe') && id !== String(cancionSel)) {
        seleccionarCancion(id);
      }
    });
  }

  async function toggleLike(btn, id) {
    const c = datos.get(id) ?? datos.get(Number(id));
    const countSpan = btn.querySelector('.count-likes');
    const yaLeGusta = btn.classList.contains('liked');

    btn.disabled = true;

    try {
      if (yaLeGusta) {
        const { error } = await supabase.from('likes_musica').delete()
          .eq('musica_id', id).eq('usuario_id', usuarioId);
        if (error) throw error;
        btn.classList.remove('liked');
        btn.setAttribute('aria-pressed', 'false');
        if (c) { c.liked = false; c.likes = Math.max(0, c.likes - 1); }
      } else {
        const { error } = await supabase.from('likes_musica')
          .insert([{ musica_id: id, usuario_id: usuarioId }]);
        if (error) throw error;
        btn.classList.add('liked');
        btn.setAttribute('aria-pressed', 'true');
        if (c) { c.liked = true; c.likes += 1; }
      }
      countSpan.textContent = c ? c.likes : countSpan.textContent;
    } catch (error) {
      console.error('Error like:', error);
      showError('Error al dar like');
    } finally {
      btn.disabled = false;
    }
  }

  async function eliminarCancion(id) {
    const c = datos.get(id) ?? datos.get(Number(id));
    if (!c || c.creado_por !== usuarioId) return;
    if (!confirm(`¿Eliminar "${c.titulo}"? Esta acción no se puede deshacer.`)) return;

    const { error } = await supabase.from('musica').delete().eq('id', c.id).eq('creado_por', usuarioId);
    if (error) {
      console.error(error);
      return showError('No se pudo eliminar la canción');
    }

    if (playerActivo && elementos.get(c.id)?.contains(playerActivo.cont)) detenerReproduccion();
    elementos.get(c.id)?.remove();
    elementos.delete(c.id);
    datos.delete(c.id);
    showSuccess('Canción eliminada');
    cargarEstadisticas();

    if (cancionSel === c.id) {
      const siguiente = aplicarVista(false)[0];
      seleccionarCancion(!esMovil() && siguiente ? siguiente.id : null);
      cerrarPanelMovil();
    }
    if (!datos.size) cargarCanciones(filtroActual);
  }

  // ============================================================
  // 6. PANEL DE COMENTARIOS (derecha)
  // ============================================================
  function marcarSeleccion() {
    elementos.forEach((el, id) => el.classList.toggle('seleccionada', id === cancionSel));
  }

  function actualizarSubPanel() {
    const c = datos.get(cancionSel);
    if (!c) return;
    $('pc-sub').textContent = `${c.comentarios} ${c.comentarios === 1 ? 'comentario' : 'comentarios'} · ${c.perfil?.nombre || 'Desconocido'}`;
  }

  function seleccionarCancion(id) {
    const panel = $('panel-comentarios');
    const input = $('pc-input');
    const lista = $('pc-lista');

    // Compara respetando el tipo de id (uuid o número)
    const clave = id == null ? null : (datos.has(id) ? id : (datos.has(Number(id)) ? Number(id) : null));
    cancionSel = clave;
    marcarSeleccion();
    suscribirComentarios(clave);

    const sin = clave == null;
    panel.classList.toggle('sin-seleccion', sin);
    input.disabled = sin;
    $('pc-enviar').disabled = sin;

    if (sin) {
      $('pc-titulo').textContent = 'Comentarios';
      $('pc-sub').textContent = '';
      lista.innerHTML = `
        <div class="pc-vacio">
          <div class="estado-icono">${svg('comment', 28)}</div>
          <strong>Elige una canción</strong>
          <p>Toca "Comentarios" en una canción para leer y escribir aquí.</p>
        </div>`;
      return;
    }

    const c = datos.get(clave);
    $('pc-titulo').textContent = c.titulo;
    actualizarSubPanel();
    cargarComentarios(clave);
  }

  async function cargarComentarios(cancionId, silencioso = false) {
    const lista = $('pc-lista');

    if (!silencioso) {
      lista.innerHTML = '<div class="sk-bloque"></div><div class="sk-bloque"></div><div class="sk-bloque"></div>';
    }

    const { data: comentarios, error } = await supabase
      .from('comentarios_musica')
      .select('*')
      .eq('musica_id', cancionId)
      .order('fecha_creacion', { ascending: true })   // los nuevos abajo, junto a la caja de escribir
      .limit(300);

    if (cancionId !== cancionSel) return;

    if (error) {
      lista.innerHTML = '<div class="pc-vacio"><p>No se pudieron cargar los comentarios.</p></div>';
      return;
    }

    await obtenerPerfiles(comentarios.map(c => c.usuario_id));
    if (cancionId !== cancionSel) return;

    const cercaDelFondo = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 140;

    // Mantiene el contador de la tarjeta y del panel sincronizado con la base de datos
    const c = datos.get(cancionId);
    if (c) {
      c.comentarios = comentarios.length;
      const span = elementos.get(cancionId)?.querySelector('.count-comentarios');
      if (span) span.textContent = c.comentarios;
      actualizarSubPanel();
    }

    if (!comentarios.length) {
      lista.innerHTML = `
        <div class="pc-vacio">
          <div class="estado-icono">${svg('comment', 28)}</div>
          <strong>Aún no hay comentarios</strong>
          <p>Escribe el primero abajo.</p>
        </div>`;
      return;
    }

    lista.innerHTML = '';
    comentarios.forEach(com => {
      const perfil = cachePerfiles.get(com.usuario_id) || {};
      const esMio = com.usuario_id === usuarioId;
      const div = document.createElement('div');
      div.className = 'comentario-item';
      div.dataset.id = com.id;
      div.innerHTML = `
        ${avatarHTML(perfil, com.usuario_id, 'foto-perfil-comentario')}
        <div class="comentario-contenido">
          <div class="comentario-usuario">${esc(perfil.nombre || 'Usuario')} <span class="tiempo">· ${esc(tiempoRelativo(com.fecha_creacion))}</span></div>
          <div class="comentario-texto">${esc(com.comentario)}</div>
        </div>
        ${esMio ? `<button type="button" class="btn-borrar-comentario" aria-label="Eliminar comentario" title="Eliminar comentario">${svg('trash', 16)}</button>` : ''}
      `;
      lista.appendChild(div);
    });

    if (!silencioso || cercaDelFondo) lista.scrollTop = lista.scrollHeight;
  }

  function suscribirComentarios(cancionId) {
    if (canalComentarios) {
      supabase.removeChannel(canalComentarios);
      canalComentarios = null;
    }
    if (cancionId == null) return;

    canalComentarios = supabase.channel(`comentarios-musica-${cancionId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'comentarios_musica', filter: `musica_id=eq.${cancionId}` },
        (payload) => {
          // Los propios ya se refrescan al enviar
          if (payload.new.usuario_id !== usuarioId && cancionId === cancionSel) {
            cargarComentarios(cancionId, true);
          }
        })
      .subscribe();
  }

  async function enviarComentario() {
    if (enviandoComentario || cancionSel == null) return;
    const input = $('pc-input');
    const texto = input.value.trim();

    if (!texto) {
      showWarning('Escribe un comentario antes de enviar');
      return;
    }

    const id = cancionSel;
    enviandoComentario = true;
    $('pc-enviar').disabled = true;

    try {
      const { error } = await supabase.from('comentarios_musica').insert([{
        musica_id: id, usuario_id: usuarioId, comentario: texto
      }]);
      if (error) throw error;

      input.value = '';
      autoajustarInput();
      await cargarComentarios(id, true);
      const lista = $('pc-lista');
      if (id === cancionSel) lista.scrollTo({ top: lista.scrollHeight, behavior: 'smooth' });

    } catch (error) {
      console.error('Error comentar:', error);
      showError('Error al publicar comentario');
    } finally {
      enviandoComentario = false;
      $('pc-enviar').disabled = cancionSel == null;
      if (tienePuntero()) input.focus();
    }
  }

  async function borrarComentario(comId) {
    if (!confirm('¿Eliminar este comentario?')) return;
    const id = cancionSel;
    const { error } = await supabase.from('comentarios_musica').delete()
      .eq('id', comId).eq('usuario_id', usuarioId);
    if (error) {
      console.error(error);
      return showError('No se pudo eliminar el comentario');
    }
    cargarComentarios(id, true);
    cargarEstadisticas();
  }

  function autoajustarInput() {
    const t = $('pc-input');
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight, 120) + 'px';
    $('pc-contador').textContent = `${t.value.length}/500`;
  }

  function configurarPanelComentarios() {
    const input = $('pc-input');

    $('pc-enviar').addEventListener('click', enviarComentario);
    // El botón no le quita el foco al textarea (el teclado móvil no se cierra)
    $('pc-enviar').addEventListener('mousedown', (e) => e.preventDefault());

    input.addEventListener('input', autoajustarInput);
    input.addEventListener('keydown', (e) => {
      // Escritorio: Enter envía (Shift+Enter = salto de línea). Móvil: Enter siempre es salto de línea
      if (e.key === 'Enter' && !e.shiftKey && tienePuntero() && !e.isComposing) {
        e.preventDefault();
        enviarComentario();
      }
    });

    $('pc-lista').addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-borrar-comentario');
      if (btn) borrarComentario(btn.closest('.comentario-item').dataset.id);
    });

    $('pc-cerrar').addEventListener('click', cerrarPanelMovil);
    window.matchMedia('(max-width: 768px)').addEventListener('change', cerrarPanelMovil);

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', ajustarViewport);
      window.visualViewport.addEventListener('scroll', ajustarViewport);
    }
  }

  // Móvil: comentarios en pantalla completa
  function abrirPanelMovil() {
    focoPrevio = document.activeElement;
    $('panel-comentarios').classList.add('abierto');
    document.body.classList.add('no-scroll');
    ajustarViewport();
    const lista = $('pc-lista');
    lista.scrollTop = lista.scrollHeight;
  }

  function cerrarPanelMovil() {
    const panel = $('panel-comentarios');
    if (!panel.classList.contains('abierto')) return;
    panel.classList.remove('abierto');
    document.body.classList.remove('no-scroll');
    ajustarViewport();
    focoPrevio?.focus?.();
  }

  // Ajusta el panel a la altura realmente visible cuando aparece el teclado
  function ajustarViewport() {
    const panel = $('panel-comentarios');
    const vv = window.visualViewport;
    const activo = vv && esMovil() && panel.classList.contains('abierto');

    if (activo) {
      panel.style.bottom = 'auto';
      panel.style.top = vv.offsetTop + 'px';
      panel.style.height = vv.height + 'px';
      if (document.activeElement === $('pc-input')) {
        const lista = $('pc-lista');
        lista.scrollTop = lista.scrollHeight;
      }
    } else {
      panel.style.top = '';
      panel.style.bottom = '';
      panel.style.height = '';
    }
  }

  // ============================================================
  // 7. COMPARTIR NUEVA CANCIÓN
  // ============================================================
  function abrirModal() {
    focoPrevio = document.activeElement;
    $('error-crear').textContent = '';
    $('modal-musica').classList.add('abierto');
    document.body.classList.add('no-scroll');
    if (!esMovil()) $('enlace').focus();
  }

  function cerrarModal() {
    $('modal-musica').classList.remove('abierto');
    if (!$('panel-comentarios').classList.contains('abierto')) document.body.classList.remove('no-scroll');
    focoPrevio?.focus?.();
  }

  function mostrarPreview(clase, html) {
    const prev = $('preview-enlace');
    prev.hidden = false;
    prev.className = `preview-enlace ${clase}`.trim();
    prev.innerHTML = html;
  }

  // Vista previa del enlace + avisos (oEmbed). Si el servicio no responde, no bloquea.
  async function previsualizarEnlace(link) {
    const token = ++tokenPreview;
    enlaceBloqueado = false;
    const prev = $('preview-enlace');

    if (!link) { prev.hidden = true; return; }

    if (!/^https?:\/\//i.test(link)) {
      enlaceBloqueado = true;
      return mostrarPreview('error', 'El enlace debe empezar con http:// o https://');
    }

    const yt = ytInfo(link);
    const sp = link.match(RE_SP);

    if (!yt && !sp) {
      return mostrarPreview('aviso', 'No reconocemos este enlace como YouTube ni Spotify. Se mostrará como enlace externo.');
    }

    mostrarPreview('', 'Buscando vista previa...');

    let info = null;
    let noEmbebible = false;
    let noExiste = false;

    try {
      const url = yt
        ? `https://www.youtube.com/oembed?url=${encodeURIComponent(link)}&format=json`
        : `https://open.spotify.com/oembed?url=${encodeURIComponent(link)}`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);

      if (r.ok) info = await r.json();
      else if (yt && (r.status === 401 || r.status === 403)) noEmbebible = true;
      else if (r.status === 404 || r.status === 400) noExiste = true;
    } catch { /* sin red o bloqueado por el navegador: seguimos sin vista previa */ }

    if (token !== tokenPreview) return;

    if (noExiste) {
      enlaceBloqueado = true;
      return mostrarPreview('error', 'No encontramos ese contenido. Revisa que el enlace sea correcto y público.');
    }

    if (noEmbebible) {
      return mostrarPreview('aviso',
        'Este video no permite reproducirse dentro de la página. Se podrá compartir, pero se abrirá en YouTube.');
    }

    if (info) {
      if (info.title && !$('titulo').value.trim()) {
        $('titulo').value = String(info.title).slice(0, 100);
        $('cont-titulo').textContent = `${$('titulo').value.length}/100`;
      }
      const miniatura = info.thumbnail_url
        ? `<img src="${esc(info.thumbnail_url)}" alt="" loading="lazy">`
        : '';
      return mostrarPreview('', `
        ${miniatura}
        <div class="pv-texto">
          <strong>${esc(info.title || 'Enlace válido')}</strong>
          <small>${yt ? 'YouTube' : 'Spotify'}${info.author_name ? ' · ' + esc(info.author_name) : ''}</small>
        </div>`);
    }

    mostrarPreview('', `<div class="pv-texto"><strong>${yt ? 'YouTube' : 'Spotify'} detectado</strong><small>No se pudo cargar la vista previa, pero el enlace es válido.</small></div>`);
  }

  function configurarCreacionMusica() {
    const modal = $('modal-musica');
    const btnCrear = $('crear-musica');
    const errorEl = $('error-crear');
    let timer;

    $('btn-abrir-formulario').addEventListener('click', abrirModal);
    $('cerrar-modal-musica').addEventListener('click', cerrarModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) cerrarModal(); });

    $('enlace').addEventListener('input', (e) => {
      clearTimeout(timer);
      const v = e.target.value.trim();
      timer = setTimeout(() => previsualizarEnlace(v), 450);
    });
    $('titulo').addEventListener('input', (e) => { $('cont-titulo').textContent = `${e.target.value.length}/100`; });
    $('descripcion').addEventListener('input', (e) => { $('cont-desc').textContent = `${e.target.value.length}/300`; });

    btnCrear.addEventListener('click', async () => {
      const titulo = $('titulo').value.trim();
      const enlace = $('enlace').value.trim();
      const descripcion = $('descripcion').value.trim();
      const genero = $('genero-select').value;

      errorEl.textContent = '';

      if (!enlace) return (errorEl.textContent = 'Pega el enlace de YouTube o Spotify.');
      if (!/^https?:\/\//i.test(enlace)) return (errorEl.textContent = 'El enlace debe empezar con http:// o https://');
      if (enlaceBloqueado) return (errorEl.textContent = 'Revisa el enlace: no parece válido.');
      if (!titulo) return (errorEl.textContent = 'Escribe el título de la canción.');
      if (!genero) return (errorEl.textContent = 'Selecciona un género.');

      btnCrear.disabled = true;
      btnCrear.textContent = 'Compartiendo...';

      try {
        // Evita publicar dos veces el mismo enlace
        const { data: repetida } = await supabase.from('musica').select('id').eq('enlace', enlace).limit(1);
        if (repetida?.length) {
          errorEl.textContent = 'Esa canción ya fue compartida. Búscala en la lista para dejar tu comentario.';
          return;
        }

        const { error } = await supabase
          .from('musica')
          .insert([{ titulo, enlace, descripcion, genero, creado_por: usuarioId }]);
        if (error) throw error;

        showSuccess('¡Música compartida exitosamente!');

        $('titulo').value = '';
        $('enlace').value = '';
        $('descripcion').value = '';
        $('genero-select').selectedIndex = 0;
        $('cont-titulo').textContent = '0/100';
        $('cont-desc').textContent = '0/300';
        $('preview-enlace').hidden = true;
        enlaceBloqueado = false;
        cerrarModal();

        cargarEstadisticas();
        cargarCanciones(filtroActual);

      } catch (error) {
        console.error('Error al compartir:', error.message);
        errorEl.textContent = 'No se pudo compartir. Inténtalo de nuevo.';
      } finally {
        btnCrear.disabled = false;
        btnCrear.textContent = 'Compartir';
      }
    });
  }

  // ============================================================
  // 8. ESTADÍSTICAS
  // ============================================================
  async function cargarEstadisticas() {
    const contenedor = $('mis-musicas');
    if (!contenedor || !usuarioId) return;
    contenedor.innerHTML = '<p class="estado-mini">Cargando...</p>';

    try {
      const [publicadasRes, likesDadosRes, misIdsRes] = await Promise.all([
        supabase.from('musica').select('*', { count: 'exact', head: true }).eq('creado_por', usuarioId),
        supabase.from('likes_musica').select('*', { count: 'exact', head: true }).eq('usuario_id', usuarioId),
        supabase.from('musica').select('id').eq('creado_por', usuarioId)
      ]);

      const ids = misIdsRes.data?.map(c => c.id) || [];
      let likesRecibidos = 0;
      let comentariosRecibidos = 0;

      if (ids.length > 0) {
        const [l, c] = await Promise.all([
          supabase.from('likes_musica').select('*', { count: 'exact', head: true }).in('musica_id', ids),
          supabase.from('comentarios_musica').select('*', { count: 'exact', head: true }).in('musica_id', ids)
        ]);
        likesRecibidos = l.count || 0;
        comentariosRecibidos = c.count || 0;
      }

      const item = (numero, label) => `
        <div class="estadistica-item">
          <div class="estadistica-numero">${numero}</div>
          <div class="estadistica-label">${label}</div>
        </div>`;

      contenedor.innerHTML =
        item(publicadasRes.count || 0, 'Publicadas') +
        item(likesDadosRes.count || 0, 'Likes dados') +
        item(likesRecibidos, 'Likes recibidos') +
        item(comentariosRecibidos, 'Comentarios recibidos');

    } catch (e) {
      console.error('Error estadísticas:', e);
      contenedor.innerHTML = '<p class="estado-mini">Error al cargar estadísticas</p>';
    }
  }

  // ============================================================
  // 9. TECLADO
  // ============================================================
  function configurarTeclado() {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if ($('modal-musica').classList.contains('abierto')) return cerrarModal();
      if ($('panel-comentarios').classList.contains('abierto')) return cerrarPanelMovil();
      if ($('menu-lateral').classList.contains('abierto')) return cerrarMenu();
    });
    window.addEventListener('resize', ajustarViewport);
  }

  // ============================================================
  // 10. NOTIFICACIONES
  // ============================================================
  function createNotification(type, message) {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const iconos = {
      success: `<svg class="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
      error: `<svg class="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
      warning: `<svg class="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
      info: `<svg class="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
    };

    notification.innerHTML = `
      <div class="notification-content">
        ${iconos[type] || ''}
        <span class="notification-message">${esc(message)}</span>
      </div>
      <button type="button" class="notification-close" aria-label="Cerrar notificación">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    let container = $('notification-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'notification-container';
      document.body.appendChild(container);
    }

    container.appendChild(notification);
    setTimeout(() => notification.classList.add('show'), 10);

    const autoClose = setTimeout(() => closeNotification(notification), 5000);

    notification.querySelector('.notification-close').addEventListener('click', () => {
      clearTimeout(autoClose);
      closeNotification(notification);
    });

    return notification;
  }

  function closeNotification(notification) {
    if (!notification || !notification.isConnected || notification.dataset.cerrando) return;
    notification.dataset.cerrando = '1';
    notification.classList.remove('show');
    notification.classList.add('hide');

    setTimeout(() => {
      notification.remove();
      const container = $('notification-container');
      if (container && container.children.length === 0) container.remove();
    }, 300);
  }

  function showSuccess(message) { return createNotification('success', message); }
  function showError(message) { return createNotification('error', message); }
  function showWarning(message) { return createNotification('warning', message); }

  // ============================================================
  // INICIALIZACIÓN
  // ============================================================
  function inicializar() {
    aplicarIconos();
    renderGeneros();
    configurarMenu();
    configurarAccionesTarjetas();
    configurarBusquedaYOrden();
    configurarPanelComentarios();
    configurarCreacionMusica();
    configurarTeclado();
    seleccionarCancion(null);
    validarSesion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

})();