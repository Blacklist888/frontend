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

  let usuarioId = null;

  // validacion sesion
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Debes iniciar sesión');
      window.location.href = '../login.html';
      return;
    }
    usuarioId = session.user.id;
  }

  // modals
  function inicializarModales() {
    const modal = document.getElementById("modal-crece");
    const abrirBtn = document.getElementById("btn-abrir-formulario");
    const cerrarBtn = document.getElementById("cerrar-modal-crece");
    const imagenInput = document.getElementById("imagen");
    const previewImagen = document.getElementById("preview-imagen");

    if(abrirBtn) abrirBtn.onclick = () => modal.style.display = "flex";
    if(cerrarBtn) cerrarBtn.onclick = () => {
      modal.style.display = "none";
      limpiarFormulario();
    };
    window.onclick = e => { 
      if (e.target === modal) {
        modal.style.display = "none";
        limpiarFormulario();
      }
    };

    // Preview de imagen
    if(imagenInput) {
      imagenInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          if (!file.type.startsWith('image/')) {
            alert('Por favor selecciona una imagen válida');
            imagenInput.value = '';
            return;
          }
          
          const reader = new FileReader();
          reader.onload = (event) => {
            previewImagen.innerHTML = `
              <div style="position: relative; display: inline-block; width: 100%;">
                <img src="${event.target.result}" style="max-width: 100%; max-height: 200px; border-radius: 12px; object-fit: contain; display: block; margin: 0 auto;">
                <button type="button" onclick="window.CreceApp.eliminarPreview()" style="position: absolute; top: 10px; right: 10px; background: #c8102e; color: white; border: none; border-radius: 50%; width: 32px; height: 32px; cursor: pointer; font-size: 1.2rem; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.3);">×</button>
              </div>
            `;
          };
          reader.readAsDataURL(file);
        }
      });
    }
  }

  function eliminarPreview() {
    const imagenInput = document.getElementById("imagen");
    const previewImagen = document.getElementById("preview-imagen");
    imagenInput.value = '';
    previewImagen.innerHTML = '';
  }

  function limpiarFormulario() {
    document.getElementById('titulo').value = '';
    document.getElementById('contenido').value = '';
    document.getElementById('imagen').value = '';
    document.getElementById('preview-imagen').innerHTML = '';
  }

  // publicar
  async function publicarEntrada() {
    const titulo = document.getElementById('titulo').value.trim();
    const contenido = document.getElementById('contenido').value.trim();
    const imagen = document.getElementById('imagen').files[0];

    if (!titulo || !contenido) {
      alert("Completa todos los campos.");
      return;
    }

    let imagen_url = null;

    if (imagen) {
      const nombreArchivo = `${usuarioId}/${Date.now()}_${imagen.name}`;
      const { error: uploadError } = await supabase
        .storage
        .from('fotos-crece')
        .upload(nombreArchivo, imagen, { upsert: true });

      if (uploadError) {
        alert("Error subiendo imagen");
        console.error(uploadError);
        return;
      }

      const { data: urlData } = supabase.storage.from("fotos-crece").getPublicUrl(nombreArchivo);
      imagen_url = urlData.publicUrl;
    }

    const { error } = await supabase
      .from('crece')
      .insert([{ 
        titulo, 
        contenido, 
        creado_por: usuarioId,
        imagen_url 
      }]);

    if (error) {
      console.error(error);
      alert("Error al publicar");
      return;
    }

    const modal = document.getElementById("modal-crece");
    modal.style.display = "none";
    limpiarFormulario();
    cargarEntradas();
  }

  // reaccionar
  async function toggleReaccion(entradaId) {
    const { data: reaccionExistente } = await supabase
      .from('reacciones_crece')
      .select('id')
      .eq('entrada_id', entradaId)
      .eq('usuario_id', usuarioId)
      .maybeSingle();

    if (reaccionExistente) {
      await supabase.from('reacciones_crece').delete().eq('id', reaccionExistente.id);
    } else {
      await supabase.from('reacciones_crece').insert({ entrada_id: entradaId, usuario_id: usuarioId });
    }

    const { count: nuevoTotal } = await supabase
      .from('reacciones_crece')
      .select('*', { count: 'exact', head: true })
      .eq('entrada_id', entradaId);

    const boton = document.querySelector(`button[onclick="window.CreceApp.toggleReaccion('${entradaId}')"]`);
    if (boton) {
        const span = boton.querySelector('span');
        if(span) span.textContent = nuevoTotal || 0;
        
        if (reaccionExistente) boton.classList.remove('activo');
        else boton.classList.add('activo');
    }
  }

  // comentar
  function mostrarFormularioComentario(entradaId) {
    const formulario = document.getElementById(`form-comentario-${entradaId}`);
    if(formulario) {
      const estaVisible = formulario.style.display === 'flex';
      formulario.style.display = estaVisible ? 'none' : 'flex';
    }
  }

  async function enviarComentario(entradaId) {
    const textarea = document.getElementById(`textarea-comentario-${entradaId}`);
    const comentario = textarea.value.trim();

    if (!comentario) return alert("Escribe un comentario");

    const { error } = await supabase
      .from('comentarios_crece')
      .insert({ 
        entrada_id: entradaId, 
        usuario_id: usuarioId, 
        comentario 
      });

    if (error) return alert("Error al comentar");

    textarea.value = '';
    document.getElementById(`form-comentario-${entradaId}`).style.display = 'none';
    
    await actualizarEntrada(entradaId);
  }

  async function verComentarios(entradaId) {
    const modalComentarios = document.getElementById('modal-comentarios');
    const contenedorComentarios = document.getElementById('lista-comentarios');
    
    contenedorComentarios.innerHTML = '<p style="text-align: center; color: var(--gris-texto);">Cargando...</p>';
    modalComentarios.style.display = 'flex';

    const { data, error } = await supabase
      .from('comentarios_crece')
      .select('*, perfil:usuario_id(nombre, foto)')
      .eq('entrada_id', entradaId)
      .order('fecha_creacion', { ascending: true });

    if (error || !data?.length) {
      contenedorComentarios.innerHTML = '<p style="text-align: center; color: var(--gris-texto);">No hay comentarios aún.</p>';
      return;
    }

    contenedorComentarios.innerHTML = '';
    
    data.forEach(com => {
      const fecha = new Date(com.fecha_creacion);
      const nombre = com.perfil?.nombre || "Anónimo";
      const foto = com.perfil?.foto || '../images/anonimo.jpeg';

      const div = document.createElement('div');
      div.className = 'comentario-item';
      div.innerHTML = `
        <img src="${foto}" class="foto-perfil-comentario">
        <div class="info-comentario">
          <div class="comentario-cabecera">
            <span class="nombre-comentario">${nombre}</span>
            <span class="fecha-comentario">${fecha.toLocaleDateString('es-PE')}</span>
          </div>
          <p class="texto-comentario">${com.comentario}</p>
        </div>
      `;
      contenedorComentarios.appendChild(div);
    });
  }

  async function actualizarEntrada(entradaId) {
    const { data: entrada, error } = await supabase
      .from("crece")
      .select(`
          *, 
          perfil:creado_por(nombre, foto)
      `)
      .eq('id', entradaId)
      .single();

    if (error || !entrada) return;

    const fecha = new Date(entrada.fecha_creacion);
    const nombre = entrada.perfil?.nombre || "Anónimo";
    const foto = entrada.perfil?.foto || '../images/anonimo.jpeg';

    const { count: totalReacciones } = await supabase
      .from('reacciones_crece').select('*', { count: 'exact', head: true }).eq('entrada_id', entrada.id);
    
    const { data: miReaccion } = await supabase
      .from('reacciones_crece').select('id').eq('entrada_id', entrada.id).eq('usuario_id', usuarioId).maybeSingle();
    
    const { count: totalComentarios } = await supabase
      .from('comentarios_crece').select('*', { count: 'exact', head: true }).eq('entrada_id', entrada.id);

    const entradaExistente = document.querySelector(`[data-entrada-id="${entradaId}"]`);
    if (!entradaExistente) return;

    const div = document.createElement("div");
    div.className = "entrada";
    div.setAttribute('data-entrada-id', entrada.id);
    
    div.innerHTML = `
      <div class="entrada-cabecera">
        <img src="${foto}" class="foto-perfil">
        <div class="info-usuario">
          <h4 class="nombre-usuario">${nombre}</h4>
          <span class="fecha-publicacion">${fecha.toLocaleDateString('es-PE', {day:'numeric', month:'short'})} • ${fecha.toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit'})}</span>
        </div>
      </div>

      <div class="entrada-contenido">
        <h3 class="titulo-entrada">${entrada.titulo}</h3>
        <p class="contenido-texto">${entrada.contenido}</p>
        ${entrada.imagen_url ? `<img src="${entrada.imagen_url}" class="imagen-publicacion" onclick="window.CreceApp.abrirPreview('${entrada.imagen_url}')">` : ""}
      </div>

      <div class="entrada-acciones">
        <button class="btn-reaccion ${miReaccion ? 'activo' : ''}" onclick="window.CreceApp.toggleReaccion('${entrada.id}')">
          ❤️ <span>${totalReacciones || 0}</span>
        </button>
        <button class="btn-comentar" onclick="window.CreceApp.mostrarFormularioComentario('${entrada.id}')">
          💬 Comentar
        </button>
        ${totalComentarios > 0 ? `<button class="btn-ver-comentarios" onclick="window.CreceApp.verComentarios('${entrada.id}')">Ver ${totalComentarios} comentario${totalComentarios > 1 ? 's' : ''}</button>` : ''}
      </div>

      <div id="form-comentario-${entrada.id}" class="formulario-comentario" style="display:none;">
        <textarea id="textarea-comentario-${entrada.id}" placeholder="Escribe tu comentario..."></textarea>
        <button onclick="window.CreceApp.enviarComentario('${entrada.id}')">Enviar</button>
      </div>
    `;
    
    entradaExistente.replaceWith(div);
  }

  // feed
  async function cargarEntradas(filtrarPropias = false) {
    const contenedor = document.getElementById("lista-entradas");
    contenedor.innerHTML = "<div class='mensaje-carga'><p>Cargando publicaciones...</p></div>";

    let query = supabase
      .from("crece")
      .select(`
          *, 
          perfil:creado_por(nombre, foto)
      `)
      .order("fecha_creacion", { ascending: false });

    if (filtrarPropias) {
      query = query.eq("creado_por", usuarioId);
    }

    const { data: entradas, error } = await query;

    if (error) {
      console.error(error);
      contenedor.innerHTML = "<div class='mensaje-carga'><p>Error al cargar publicaciones.</p></div>";
      return;
    }

    if (!entradas?.length) {
      contenedor.innerHTML = "<div class='mensaje-carga'><p>No hay publicaciones todavía.</p></div>";
      return;
    }

    contenedor.innerHTML = "";
    
    for (const entrada of entradas) {
      const fecha = new Date(entrada.fecha_creacion);
      const nombre = entrada.perfil?.nombre || "Anónimo";
      const foto = entrada.perfil?.foto || '../images/anonimo.jpeg';

      const { count: totalReacciones } = await supabase
        .from('reacciones_crece').select('*', { count: 'exact', head: true }).eq('entrada_id', entrada.id);
      
      const { data: miReaccion } = await supabase
        .from('reacciones_crece').select('id').eq('entrada_id', entrada.id).eq('usuario_id', usuarioId).maybeSingle();
      
      const { count: totalComentarios } = await supabase
        .from('comentarios_crece').select('*', { count: 'exact', head: true }).eq('entrada_id', entrada.id);

      const div = document.createElement("div");
      div.className = "entrada";
      div.setAttribute('data-entrada-id', entrada.id);
      
      div.innerHTML = `
        <div class="entrada-cabecera">
          <img src="${foto}" class="foto-perfil">
          <div class="info-usuario">
            <h4 class="nombre-usuario">${nombre}</h4>
            <span class="fecha-publicacion">${fecha.toLocaleDateString('es-PE', {day:'numeric', month:'short'})} • ${fecha.toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit'})}</span>
          </div>
        </div>

        <div class="entrada-contenido">
          <h3 class="titulo-entrada">${entrada.titulo}</h3>
          <p class="contenido-texto">${entrada.contenido}</p>
          ${entrada.imagen_url ? `<img src="${entrada.imagen_url}" class="imagen-publicacion" onclick="window.CreceApp.abrirPreview('${entrada.imagen_url}')">` : ""}
        </div>

        <div class="entrada-acciones">
          <button class="btn-reaccion ${miReaccion ? 'activo' : ''}" onclick="window.CreceApp.toggleReaccion('${entrada.id}')">
            ❤️ <span>${totalReacciones || 0}</span>
          </button>
          <button class="btn-comentar" onclick="window.CreceApp.mostrarFormularioComentario('${entrada.id}')">
            💬 
          </button>
          ${totalComentarios > 0 ? `<button class="btn-ver-comentarios" onclick="window.CreceApp.verComentarios('${entrada.id}')">Ver ${totalComentarios} comentario${totalComentarios > 1 ? 's' : ''}</button>` : ''}
        </div>

        <div id="form-comentario-${entrada.id}" class="formulario-comentario" style="display:none;">
          <textarea id="textarea-comentario-${entrada.id}" placeholder="Escribe tu comentario..."></textarea>
          <button onclick="window.CreceApp.enviarComentario('${entrada.id}')">Enviar</button>
        </div>
      `;
      contenedor.appendChild(div);
    }

    // Actualizar botones activos
    document.querySelectorAll('.menu-item').forEach(btn => btn.classList.remove('activo'));
    
    // Identificar cuál botón activar
    if(filtrarPropias) {
      // Buscar botón que llame a mostrarMios()
      const btnMios = document.querySelector('[onclick*="mostrarMios"]');
      if(btnMios) btnMios.classList.add('activo');
    } else {
      // Buscar botón que llame a mostrarTodo()
      const btnTodo = document.querySelector('[onclick*="mostrarTodo"]');
      if(btnTodo) btnTodo.classList.add('activo');
    }
  }

  // img preview
  function inicializarPreviewImagen() {
    const modalPreview = document.getElementById('modal-preview');
    const cerrarPreviewBtn = document.querySelector('.cerrar-preview');

    const cerrarPreview = () => {
      if(modalPreview) {
        modalPreview.style.display = 'none';
        document.body.style.overflow = 'auto'; 
        const imgFull = document.getElementById('img-full');
        if(imgFull) imgFull.src = '';
      }
    };

    if(cerrarPreviewBtn) cerrarPreviewBtn.onclick = cerrarPreview;
    if(modalPreview) modalPreview.onclick = (e) => { if(e.target===modalPreview) cerrarPreview(); };
    document.addEventListener('keydown', (e) => { if(e.key==="Escape") cerrarPreview(); });
  }

  function abrirPreview(url) {
    const imgFull = document.getElementById('img-full');
    const modalPreview = document.getElementById('modal-preview');
    if(imgFull && modalPreview) {
      imgFull.src = url;
      modalPreview.style.display = 'flex';
      document.body.style.overflow = 'hidden'; 
    }
  }

  // inicializar variables
  function inicializar() {
    inicializarModales();
    inicializarPreviewImagen();

    // Event listener para publicar
    document.getElementById('publicar')?.addEventListener('click', publicarEntrada);

    // Event listener para cerrar modal de comentarios
    document.getElementById('cerrar-modal-comentarios')?.addEventListener('click', () => {
      document.getElementById('modal-comentarios').style.display = 'none';
    });

    validarSesion().then(() => {
      cargarEntradas();
    });
  }

  // Esperar a que el DOM esté listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  window.CreceApp = {
    // Funciones de navegación (PARA LOS BOTONES DEL SIDEBAR)
    mostrarTodo: () => cargarEntradas(false),
    mostrarMios: () => cargarEntradas(true),
    
    // Funciones de interacción (PARA EL HTML GENERADO DINÁMICAMENTE)
    toggleReaccion: toggleReaccion,
    mostrarFormularioComentario: mostrarFormularioComentario,
    enviarComentario: enviarComentario,
    verComentarios: verComentarios,
    abrirPreview: abrirPreview,
    eliminarPreview: eliminarPreview
  };

})();