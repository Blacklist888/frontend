import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

// Encapsulado
(function() {
  'use strict'; // Modo estricto

  // Configuración Supabase
  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ'; 

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  // Variables de estado privadas
  let usuarioId = null;
  let chatActivo = null;
  let canalRealtime = null;
  let filtrosActivos = {};
  let perfilesCargados = [];
  let fotosGaleria = [];
  let idxGaleria = 0;

  // Validacion de sesión
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Debes iniciar sesión');
      window.location.href = '../login.html';
      return;
    }
    usuarioId = session.user.id;
    
    cargarOpcionesFiltros();
    cargarUsuarios();
    iniciarRealtimeGlobal();
  }

  // Utils UI
  const toggleModoModal = (activo) => {
    if (activo) document.body.classList.add('modal-abierto');
    else document.body.classList.remove('modal-abierto');
  };

  // Filtros
  async function cargarOpcionesFiltros() {
    try {
      const response = await fetch('../../inicio.html');
      if(response.ok) {
        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        ['genero', 'carrera', 'sede', 'interes'].forEach(id => {
            const origen = doc.querySelector(`#${id}`);
            const destino = document.getElementById(`filtro-${id}`);
            if(origen && destino) {
                destino.innerHTML += Array.from(origen.options)
                    .filter(o => o.value)
                    .map(o => `<option value="${o.value}">${o.textContent}</option>`).join('');
            }
        });
      }
    } catch (e) { console.log("Filtros externos no cargados"); }
  }

  function aplicarFiltros() {
    const genero = document.getElementById('filtro-genero').value;
    const edadMin = parseInt(document.getElementById('filtro-edad-min').value) || 17;
    const edadMax = parseInt(document.getElementById('filtro-edad-max').value) || 35;
    const carrera = document.getElementById('filtro-carrera').value;
    const sede = document.getElementById('filtro-sede').value;
    const interes = document.getElementById('filtro-interes').value;

    if (edadMin > edadMax) return alert('Edad mínima mayor a máxima');

    filtrosActivos = { genero, edadMin, edadMax, carrera, sede, interes };

    const filtrados = perfilesCargados.filter(p => {
      if (genero && p.genero !== genero) return false;
      if (p.edad < edadMin || p.edad > edadMax) return false;
      if (carrera && p.carrera !== carrera) return false;
      if (sede && p.sede !== sede) return false;
      if (interes && p.interes !== interes && p.interes_social !== interes) return false;
      return true;
    });

    mostrarFiltrosActivos();
    renderizarUsuarios(filtrados);
    const modalFiltros = document.getElementById('modal-filtros');
    if(modalFiltros) modalFiltros.style.display = 'none';
    toggleModoModal(false);
  }

  function mostrarFiltrosActivos() {
    const div = document.getElementById('filtros-activos');
    if(!div) return;
    let html = '';
    const tag = (txt, t) => `<div class="filtro-tag">${txt} <button onclick="window.BondlyApp.eliminarFiltro('${t}')">×</button></div>`;
    
    if(filtrosActivos.genero) html += tag(filtrosActivos.genero, 'genero');
    if(filtrosActivos.edadMin !== 17) html += tag(`Edad ${filtrosActivos.edadMin}-${filtrosActivos.edadMax}`, 'edad');
    if(filtrosActivos.carrera) html += tag(filtrosActivos.carrera.substring(0,15)+'...', 'carrera');
    
    div.innerHTML = html;
    div.style.display = html ? 'flex' : 'none';
  }

  function eliminarFiltro(tipo) {
    if(tipo === 'edad') {
        document.getElementById('filtro-edad-min').value = 17;
        document.getElementById('filtro-edad-max').value = 35;
    } else {
        document.getElementById(`filtro-${tipo}`).value = '';
    }
    aplicarFiltros();
  }

  function limpiarFiltros() {
    ['genero','carrera','sede','interes'].forEach(id => document.getElementById(`filtro-${id}`).value = '');
    document.getElementById('filtro-edad-min').value = 17;
    document.getElementById('filtro-edad-max').value = 35;
    aplicarFiltros();
  }

  // Imágenes
  async function subirImagenMensaje(file) {
    const ext = file.name.split('.').pop();
    const path = `${usuarioId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('fotos-mensaje').upload(path, file);
    if(error) throw error;
    const { data } = supabase.storage.from('fotos-mensaje').getPublicUrl(path);
    return data.publicUrl;
  }

  function abrirModalImagen(src) {
    let m = document.getElementById('modal-imagen-grande');
    if(!m) {
        m = document.createElement('div'); m.id = 'modal-imagen-grande';
        m.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.95);z-index:9999;display:none;justify-content:center;align-items:center;";
        m.innerHTML = `<img id="img-grande" style="max-height:90%;max-width:90%;border-radius:10px;"><button onclick="this.parentElement.style.display='none'" style="position:absolute;top:20px;right:20px;background:none;border:none;color:white;font-size:30px;">×</button>`;
        document.body.appendChild(m);
        m.onclick = (e) => { if(e.target===m) m.style.display='none'; };
    }
    document.getElementById('img-grande').src = src;
    m.style.display = 'flex';
  }

  // Feed de Usuarios
  async function cargarUsuarios() {
    try {
      const { data, error } = await supabase.from('perfil').select('*').neq('id', usuarioId);
      if(error) throw error;
      perfilesCargados = data.sort(() => Math.random() - 0.5);
      aplicarFiltros();
    } catch (e) { console.error(e); }
  }

  async function renderizarUsuarios(perfiles) {
    const lista = document.getElementById("lista-usuarios");
    const contador = document.getElementById("contador-resultados");
    if(!lista) return;
    
    if(contador) contador.textContent = `Mostrando ${perfiles.length} perfil${perfiles.length !== 1 ? 'es' : ''}`;
    lista.innerHTML = "";

    const icons = {
      friends: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" /><path d="M6 21v-2a4 4 0 0 1 4 -4h4" /><path d="M15 19l2 2l4 -4" /></svg>`,
      pending: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8l0 4l2 2" /><path d="M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5" /></svg>`,
      accept: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M12 9v4" /><path d="M12 16v.01" /></svg>`,
      add: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" /><path d="M16 19h6" /><path d="M19 16v6" /><path d="M6 21v-2a4 4 0 0 1 4 -4h4" /></svg>`
    };

    for (const perfil of perfiles) {
      const [conn, sol] = await Promise.all([
          verificarConexion(usuarioId, perfil.id),
          verificarSolicitud(usuarioId, perfil.id)
      ]);

      const div = document.createElement("div");
      div.className = "usuario";
      div.style = "display:flex;gap:15px;padding:15px;border-bottom:1px solid #eee;align-items:center;";

      let btnHtml = '';
      
      if (conn.data) {
          btnHtml = `<button disabled style="background:#a708d2;color:white;border:none;border-radius:6px;padding:8px 12px;font-weight:bold;display:flex;gap:6px;align-items:center;cursor:default;">${icons.friends} Amigos</button>`;
      } else if (sol.data) {
          if(sol.data.emisor_id === usuarioId) {
              btnHtml = `<button disabled style="background:#6c757d;color:white;border:none;border-radius:6px;padding:8px 12px;font-weight:bold;display:flex;gap:6px;align-items:center;cursor:default;">${icons.pending} Enviada</button>`;
          } else {
              btnHtml = `<button onclick="window.BondlyApp.responderSolicitud('${sol.data.id}', 'aceptada')" style="background:#28a745;color:white;border:none;border-radius:6px;padding:8px 12px;font-weight:bold;display:flex;gap:6px;align-items:center;cursor:pointer;">${icons.accept} Aceptar</button>`;
          }
      } else {
          btnHtml = `<button onclick="window.BondlyApp.enviarSolicitud('${perfil.id}', this)" style="background:#00aaff;color:white;border:none;border-radius:6px;padding:8px 12px;font-weight:bold;display:flex;gap:6px;align-items:center;cursor:pointer;">${icons.add} Agregar</button>`;
      }

      div.innerHTML = `
          <img src="${perfil.foto || '../images/anonimo.jpeg'}" style="width:60px;height:60px;border-radius:50%;object-fit:cover;">
          <div style="flex:1;">
              <strong>${perfil.nombre}</strong><br>
              <small style="color:#666">${perfil.carrera || ''}</small><br>
              <small style="color:#888">${perfil.sede || ''}</small>
          </div>
          <div style="display:flex;gap:10px;">
              <button onclick="window.BondlyApp.mostrarInfoUsuario('${perfil.id}')" style="background:#e41515;color:white;border:none;border-radius:6px;padding:8px 12px;font-weight:bold;cursor:pointer;">Ver perfil</button>
              ${btnHtml}
          </div>
      `;
      lista.appendChild(div);
    }
  }

  // Interacciones
  async function enviarSolicitud(receptorId, btn) {
    try {
        const { error } = await supabase.from('solicitudes').insert({
            emisor_id: usuarioId, receptor_id: receptorId, estado: 'pendiente'
        });
        if(error) throw error;
        
        btn.innerHTML = '✓ Enviada';
        btn.style.background = '#6c757d';
        btn.disabled = true;
        alert("Solicitud enviada");
    } catch(e) { alert("Error: " + e.message); }
  }

  async function responderSolicitud(id, rpta) {
    try {
        const { data: sol } = await supabase.from('solicitudes')
            .update({estado:rpta, fecha_respuesta:new Date()}).eq('id',id).select().single();
        if(rpta === 'aceptada') {
            await supabase.from('conexiones').insert({usuario1_id:sol.emisor_id, usuario2_id:sol.receptor_id});
            cargarUsuarios();
        }
        alert(rpta === 'aceptada' ? "¡Conectados!" : "Rechazada");
        cargarNotificaciones();
    } catch(e) { console.error(e); }
  }

  async function cargarNotificaciones() {
    const { data } = await supabase.from('solicitudes').select('*, emisor:emisor_id(nombre,foto)')
        .eq('receptor_id', usuarioId).eq('estado', 'pendiente');
    const div = document.getElementById('contenido-notificaciones');
    if(!data?.length) return div.innerHTML = "<p>Sin solicitudes pendientes</p>";
    
    div.innerHTML = data.map(s => `
        <div class="notificacion-item" style="display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid #eee;">
            <img src="${s.emisor.foto||'../images/anonimo.jpeg'}" style="width:40px;height:40px;border-radius:50%;">
            <div style="flex:1"><strong>${s.emisor.nombre}</strong> quiere conectar</div>
            <button onclick="window.BondlyApp.responderSolicitud('${s.id}','aceptada')" style="color:green;cursor:pointer;">✔</button>
            <button onclick="window.BondlyApp.responderSolicitud('${s.id}','rechazada')" style="color:red;cursor:pointer;">✖</button>
        </div>
    `).join('');
  }

  // Chat
  async function cargarConversaciones() {
    const { data: conns } = await supabase.from('conexiones').select('*')
        .or(`usuario1_id.eq.${usuarioId},usuario2_id.eq.${usuarioId}`);
    
    const div = document.getElementById('contenido-mensajes');
    if(!conns?.length) return div.innerHTML = "<p style='color:#ccc;padding:20px;'>No tienes chats activos</p>";
    
    const chats = await Promise.all(conns.map(async c => {
        const otroId = c.usuario1_id === usuarioId ? c.usuario2_id : c.usuario1_id;
        const { data: p } = await supabase.from('perfil').select('nombre,foto').eq('id', otroId).single();
        const { data: msg } = await supabase.from('mensaje').select('*')
            .or(`and(emisor_id.eq.${usuarioId},receptor_id.eq.${otroId}),and(emisor_id.eq.${otroId},receptor_id.eq.${usuarioId})`)
            .order('fecha_envio', {ascending:false}).limit(1).maybeSingle();
        
        return { id: c.id, otroId, nombre: p?.nombre || 'Usuario', foto: p?.foto, msg };
    }));
    
    chats.sort((a,b) => (b.msg ? new Date(b.msg.fecha_envio) : 0) - (a.msg ? new Date(a.msg.fecha_envio) : 0));

    div.innerHTML = chats.map(c => {
        let fechaDisplay = '';
        let textoPreview = 'Inicia la conversación';
        
        if (c.msg) {
            const d = new Date(c.msg.fecha_envio);
            // Correccion horaria Peru
            const peruTime = new Date(d.getTime() - (5*60*60*1000));
            
            const hoy = new Date();
            const msgFecha = peruTime.toLocaleDateString('es-PE');
            const hoyFecha = hoy.toLocaleDateString('es-PE');

            fechaDisplay = msgFecha === hoyFecha
                ? peruTime.toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit'})
                : peruTime.toLocaleDateString('es-PE', {day:'2-digit', month:'2-digit'});
            
            const prefijo = c.msg.emisor_id === usuarioId ? 'Tú: ' : '';
            textoPreview = c.msg.fotomensaje ? '📷 Foto' : c.msg.mensaje;
            textoPreview = prefijo + textoPreview;
        }

        return `
        <div class="notificacion-item" onclick="window.BondlyApp.abrirChat('${c.otroId}','${c.nombre}')" 
             style="cursor:pointer; padding:15px; border-bottom:1px solid #333; display:flex; gap:15px; align-items:center; transition:background 0.2s;">
            <img src="${c.foto||'../images/anonimo.jpeg'}" style="width:50px; height:50px; border-radius:50%; object-fit:cover;">
            <div style="flex:1;">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                    <strong style="color:#e9edef; font-size:16px;">${c.nombre}</strong>
                    <small style="color:#8696a0; font-size:12px;">${fechaDisplay}</small>
                </div>
                <div style="color:#8696a0; font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:200px;">
                    ${textoPreview}
                </div>
            </div>
        </div>`;
    }).join('');
  }

  async function abrirChat(otroId, nombre) {
    chatActivo = otroId;
    
    const { data } = await supabase.from('perfil').select('foto').eq('id', otroId).single();
    const foto = data?.foto || '../images/anonimo.jpeg';

    const header = document.getElementById('chat-header');
    header.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px; width:100%;">
            <button class="btn-back-chat" onclick="window.BondlyApp.volverAListaChats()" style="background:none; border:none; color:#aebac1; font-size:24px; cursor:pointer;">⬅</button>
            <img src="${foto}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;">
            <h3 style="margin:0; color:#e9edef; flex:1;">${nombre}</h3>
            <button onclick="window.BondlyApp.mostrarInfoUsuario('${otroId}')" style="background:none; border:none; color:#00a884; font-size:24px; cursor:pointer;">ℹ</button>
        </div>
    `;
    
    const modal = document.getElementById('modal-mensajes');
    modal.style.display = 'block';
    
    toggleModoModal(true);
    document.querySelector('.mensajes-layout')?.classList.add('vista-chat');
    document.querySelector('.chat-input-area')?.classList.add('activa');

    cargarMensajesHistoricos();
  }

  function volverAListaChats() {
    document.querySelector('.mensajes-layout')?.classList.remove('vista-chat');
    document.querySelector('.chat-input-area')?.classList.remove('activa');
    chatActivo = null;
  }

  function iniciarRealtimeGlobal() {
    if (canalRealtime) supabase.removeChannel(canalRealtime);

    canalRealtime = supabase.channel('chat-global')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensaje' }, 
        (payload) => {
            const nuevoMensaje = payload.new;
            if (chatActivo && 
               ((nuevoMensaje.emisor_id === chatActivo && nuevoMensaje.receptor_id === usuarioId) || 
                (nuevoMensaje.emisor_id === usuarioId && nuevoMensaje.receptor_id === chatActivo))) {
                
                const contenedor = document.getElementById('chat-mensajes');
                if (contenedor) {
                    renderizarUnMensaje(nuevoMensaje, contenedor);
                    contenedor.scrollTop = contenedor.scrollHeight;
                }
            }
            const modalAbierto = document.getElementById('modal-mensajes').style.display === 'block';
            if (modalAbierto) setTimeout(() => cargarConversaciones(), 500);
        })
        .subscribe();
  }

  async function cargarMensajesHistoricos() {
    if(!chatActivo) return;
    const div = document.getElementById('chat-mensajes');
    div.innerHTML = '<p style="text-align:center; color:#8696a0;">Cargando...</p>';

    const { data } = await supabase.from('mensaje').select('*')
        .or(`and(emisor_id.eq.${usuarioId},receptor_id.eq.${chatActivo}),and(emisor_id.eq.${chatActivo},receptor_id.eq.${usuarioId})`)
        .order('fecha_envio', { ascending: true });
        
    div.innerHTML = '';
    data.forEach(m => renderizarUnMensaje(m, div));
    
    setTimeout(() => {
        div.scrollTop = div.scrollHeight;
    }, 100);
  }

  function renderizarUnMensaje(m, contenedor) {
    const d = new Date(m.fecha_envio);
    const peruTime = new Date(d.getTime() - (5*60*60*1000));
    
    const hora = peruTime.toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit', hour12:true});
    const fechaStr = peruTime.toLocaleDateString('es-PE');

    const ultimoMsg = contenedor.lastElementChild;
    const ultimaFecha = ultimoMsg ? ultimoMsg.getAttribute('data-fecha') : null;

    if (ultimaFecha !== fechaStr) {
        let label = fechaStr;
        const hoy = new Date();
        const ayer = new Date(Date.now() - 86400000);
        
        const hoyStr = hoy.toLocaleDateString('es-PE');
        const ayerStr = ayer.toLocaleDateString('es-PE');

        if(fechaStr === hoyStr) label = 'Hoy';
        else if(fechaStr === ayerStr) label = 'Ayer';

        contenedor.insertAdjacentHTML('beforeend', `
            <div class="fecha-separador" style="text-align:center; margin:12px 0;">
                <span style="background:#182229; color:#8696a0; padding:5px 12px; border-radius:8px; font-size:12px; box-shadow: 0 1px 0.5px rgba(0,0,0,0.13);">${label}</span>
            </div>
        `);
    }

    const esMio = m.emisor_id === usuarioId;
    const bg = esMio ? '#005c4b' : '#202c33';
    const align = esMio ? 'flex-end' : 'flex-start';

    let contenido = '';
    if(m.fotomensaje) {
        contenido += `<img src="${m.fotomensaje}" onclick="window.BondlyApp.abrirModalImagen('${m.fotomensaje}')" 
        style="max-width:250px; max-height:250px; border-radius:8px; margin-bottom:4px; cursor:pointer; display:block; object-fit:cover;">`;
    }
    if(m.mensaje) {
        contenido += `<span style="font-size:14.2px; line-height:19px; color:#e9edef;">${m.mensaje}</span>`;
    }

    const html = `
        <div class="msg-row" data-fecha="${fechaStr}" style="display:flex; justify-content:${align}; margin-bottom:2px; padding:0 8px;">
            <div style="background:${bg}; color:white; padding:5px 6px 6px 7px; border-radius:7.5px; max-width:80%; position:relative; box-shadow: 0 1px 0.5px rgba(0,0,0,0.13); min-width: 70px;">
                ${contenido}
                <div style="text-align:right; font-size:10px; color:rgba(255,255,255,0.6); margin-top:1px; margin-left:8px; display:inline-block; float:right; vertical-align:bottom; line-height:15px;">
                    ${hora}
                    ${esMio ? '<span style="color:#53bdeb; margin-left:2px;"></span>' : ''}
                </div>
            </div>
        </div>
    `;
    contenedor.insertAdjacentHTML('beforeend', html);
  }

  async function enviarMensaje() {
    const input = document.getElementById('input-mensaje');
    const fotoInput = document.getElementById('foto-mensaje-input');
    const txt = input.value.trim();
    
    if(!txt && !fotoInput.files.length) return;
    if(!chatActivo) return;

    try {
        let url = null;
        if(fotoInput.files.length > 0) {
            url = await subirImagenMensaje(fotoInput.files[0]);
        }
        
        const { error } = await supabase.from('mensaje').insert({
            emisor_id: usuarioId,
            receptor_id: chatActivo,
            mensaje: txt || null,
            fotomensaje: url
        });

        if (error) throw error;
        
        input.value = '';
        fotoInput.value = '';
        document.getElementById('preview-foto-mensaje').innerHTML = '';
        
    } catch(e) { alert("Error: " + e.message); }
  }

  function eliminarPreviewMensaje() {
    document.getElementById('foto-mensaje-input').value = '';
    document.getElementById('preview-foto-mensaje').innerHTML = '';
  }

  // Info Modal
  async function mostrarInfoUsuario(id) {
    const { data: p } = await supabase.from('perfil').select('*').eq('id', id).single();
    const { data: f } = await supabase.from('fotos_usuario').select('url').eq('usuario_id', id);
    
    const fotos = [p.foto || '../images/anonimo.jpeg'];
    if (f) fotos.push(...f.map(x => x.url));
    
    fotosGaleria = fotos;
    idxGaleria = 0;
    
    const modalPerfil = document.getElementById('modalPerfil');
    
    modalPerfil.innerHTML = `
        <div class="modal-layout">
            <div class="modal-foto-area">
                ${fotos.length > 1 ? `<button class="nav-btn prev" onclick="window.BondlyApp.moverGaleria(-1)">‹</button>` : ''}
                
                <div class="img-container">
                    <img id="img-modal-main" src="${fotos[0]}">
                    ${fotos.length > 1 ? `<div id="contador-fotos" class="contador-fotos">${idxGaleria + 1} / ${fotos.length}</div>` : ''}
                </div>
                
                ${fotos.length > 1 ? `<button class="nav-btn next" onclick="window.BondlyApp.moverGaleria(1)">›</button>` : ''}
            </div>
            
            <div class="modal-info-area">
                <h2>${p.nombre || 'Usuario'}</h2>
                <p class="desc">${p.descripcion || 'Blacklist'}</p>
                
                <div class="info-grid">
                    ${p.edad ? `<div class="info-card"><p><strong>Edad:</strong> <span>${p.edad} años</span></p></div>` : ''}
                    ${p.carrera ? `<div class="info-card"><p><strong>Carrera:</strong> <span>${p.carrera}</span></p></div>` : ''}
                    ${p.genero ? `<div class="info-card"><p><strong>Género:</strong> <span>${p.genero}</span></p></div>` : ''}
                    ${p.sede ? `<div class="info-card"><p><strong>Sede:</strong> <span>${p.sede}</span></p></div>` : ''}
                    ${p.interes ? `<div class="info-card"><p><strong>Interés:</strong> <span>${p.interes}</span></p></div>` : ''}
                </div>
                
                <button class="btn-cerrar-modal" onclick="window.BondlyApp.cerrarModalPerfil()">Cerrar</button>
            </div>
        </div>
    `;
    
    modalPerfil.style.zIndex = '2147483647'; 
    modalPerfil.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    toggleModoModal(true);
  }

  function cerrarModalPerfil() {
    const modalPerfil = document.getElementById('modalPerfil');
    modalPerfil.style.display = 'none';
    modalPerfil.style.zIndex = '';
    document.body.style.overflow = '';
    toggleModoModal(false);
  }

  function moverGaleria(d) {
    idxGaleria = (idxGaleria + d + fotosGaleria.length) % fotosGaleria.length;
    const img = document.getElementById('img-modal-main');
    if (img) {
        img.style.opacity = '0';
        setTimeout(() => {
            img.src = fotosGaleria[idxGaleria];
            img.style.opacity = '1';
            
            const contador = document.getElementById('contador-fotos');
            if (contador && fotosGaleria.length > 1) {
                contador.textContent = `${idxGaleria + 1} / ${fotosGaleria.length}`;
            }
        }, 200);
    }
  }

  // Auxiliares
  const verificarConexion = async (a, b) => supabase.from('conexiones').select('*').or(`and(usuario1_id.eq.${a},usuario2_id.eq.${b}),and(usuario1_id.eq.${b},usuario2_id.eq.${a})`).maybeSingle();
  const verificarSolicitud = async (a, b) => supabase.from('solicitudes').select('*').or(`and(emisor_id.eq.${a},receptor_id.eq.${b}),and(emisor_id.eq.${b},receptor_id.eq.${a})`).eq('estado','pendiente').maybeSingle();

  // Inicialización
  function inicializar() {
    // Listeners del DOM
    document.getElementById('btn-filtros')?.addEventListener('click', () => { 
        document.getElementById('modal-filtros').style.display='block'; 
        toggleModoModal(true); 
    });

    document.getElementById('btn-aplicar-filtros')?.addEventListener('click', aplicarFiltros);
    document.getElementById('btn-limpiar-filtros')?.addEventListener('click', limpiarFiltros);

    document.getElementById('btn-notificaciones')?.addEventListener('click', () => {
        cargarNotificaciones();
        document.getElementById('modal-notificaciones').style.display='block';
        toggleModoModal(true);
    });

    document.getElementById('btn-mensajes')?.addEventListener('click', () => {
        cargarConversaciones();
        document.getElementById('modal-mensajes').style.display='block';
        toggleModoModal(true);
    });

    document.querySelectorAll('.cerrar').forEach(x => x.onclick = function() {
        this.closest('.modal').style.display = 'none';
        toggleModoModal(false);
        if(this.closest('#modal-mensajes')) {
            chatActivo = null;
            document.querySelector('.mensajes-layout')?.classList.remove('vista-chat');
            document.querySelector('.chat-input-area')?.classList.remove('activa');
        }
    });

    window.onclick = (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
            chatActivo = null;
            toggleModoModal(false);
            document.querySelector('.mensajes-layout')?.classList.remove('vista-chat');
            document.querySelector('.chat-input-area')?.classList.remove('activa');
        }
    };

    document.getElementById('foto-mensaje-input')?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        const preview = document.getElementById('preview-foto-mensaje');
        
        if (file) {
            if (!file.type.startsWith('image/')) {
                alert('Por favor selecciona una imagen válida');
                e.target.value = '';
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                alert('La imagen no debe superar 5MB');
                e.target.value = '';
                return;
            }
            
            const reader = new FileReader();
            reader.onload = (event) => {
                preview.innerHTML = `
                    <div style="position: relative; display: inline-block; margin: 5px 0;">
                        <img src="${event.target.result}" style="width: 80px; height: 80px; border-radius: 8px; object-fit: cover;">
                        <button type="button" onclick="window.BondlyApp.eliminarPreviewMensaje()" style="position: absolute; top: -5px; right: -5px; background: #ef4444; color: white; border: none; border-radius: 50%; width: 20px; height: 20px; cursor: pointer; font-size: 12px; padding: 0;">×</button>
                    </div>
                `;
            };
            reader.readAsDataURL(file);
        }
    });

    document.getElementById('input-mensaje')?.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            enviarMensaje();
        }
    });

    // Validar sesion al iniciar
    validarSesion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  // API Pública
  window.BondlyApp = {
    aplicarFiltros: aplicarFiltros,
    eliminarFiltro: eliminarFiltro,
    abrirModalImagen: abrirModalImagen,
    mostrarInfoUsuario: mostrarInfoUsuario,
    cerrarModalPerfil: cerrarModalPerfil,
    moverGaleria: moverGaleria,
    enviarSolicitud: enviarSolicitud,
    responderSolicitud: responderSolicitud,
    abrirChat: abrirChat,
    volverAListaChats: volverAListaChats,
    eliminarPreviewMensaje: eliminarPreviewMensaje,
    enviarMensaje: enviarMensaje // <--- ¡AQUÍ ESTÁ LA SOLUCIÓN!
  };

})();