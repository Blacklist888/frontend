import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

// Encapsulado
(function() {
  'use strict'; // Modo estricto

  // Credenciales Supabase
  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ';

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  // Variables de estado
  let usuarioId = null;
  let todasLasMentorias = [];

  // Elementos DOM (se inicializan en la funcion inicializar para seguridad)
  let modal, btnAbrirModal, btnCerrarModal, btnPublicar;
  let btnAdjuntarFoto, tituloInput, descripcionInput, fotoPreInput;
  let previewPre, mentoriasDiv, buscarInput, btnVolver;
  let totalPreguntasElement, totalRespuestasElement, usuariosActivosElement;

  // VALIDAR SESION
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Debes iniciar sesión');
      window.location.href = '../login.html';
      return;
    }
    usuarioId = session.user.id;
    cargarMentorias();
  }

  // MODAL Y PREVIEW
  function configurarModal() {
    if (btnAbrirModal) btnAbrirModal.onclick = () => modal.style.display = 'flex';
    if (btnCerrarModal) btnCerrarModal.onclick = () => modal.style.display = 'none';

    window.onclick = (e) => {
      if (e.target === modal) {
        modal.style.display = 'none';
      }
    };

    if (btnAdjuntarFoto) btnAdjuntarFoto.onclick = () => fotoPreInput.click();

    if (fotoPreInput) {
      fotoPreInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          if (!file.type.startsWith('image/')) {
            alert('Archivo inválido. Solo imágenes.');
            return;
          }
          if (file.size > 5 * 1024 * 1024) {
            alert('Imagen muy grande. Máximo 5MB.');
            return;
          }
          
          const reader = new FileReader();
          reader.onload = (event) => {
            previewPre.innerHTML = `
              <div style="position: relative; display: inline-block;">
                <img src="${event.target.result}" style="max-width: 100%; max-height: 300px; border-radius: 12px;">
                <button type="button" onclick="window.MentoriaApp.eliminarPreviewPre()" style="position: absolute; top: 10px; right: 10px; background: #c8102e; color: white; border: none; border-radius: 50%; width: 30px; height: 30px; cursor: pointer; font-size: 1.2rem;">×</button>
              </div>
            `;
          };
          reader.readAsDataURL(file);
        }
      });
    }
  }

  function eliminarPreviewPre() {
    if(fotoPreInput) fotoPreInput.value = '';
    if(previewPre) previewPre.innerHTML = '';
  }

  // SUBIR IMAGEN
  async function subirImagen(file, bucket) {
    const ext = file.name.split('.').pop();
    const path = `${usuarioId}/${Date.now()}.${ext}`;
    
    const { error } = await supabase.storage.from(bucket).upload(path, file);
    if (error) throw error;
    
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  // ESTADISTICAS
  function actualizarEstadisticas() {
    const totalPreguntas = todasLasMentorias.length;
    const totalRespuestas = todasLasMentorias.reduce((total, m) => total + (m.respuestas_mentoria?.length || 0), 0);
    
    const usuariosUnicos = new Set();
    todasLasMentorias.forEach(m => {
      if (m.perfil?.nombre) usuariosUnicos.add(m.perfil.nombre);
    });
    todasLasMentorias.forEach(m => {
      m.respuestas_mentoria?.forEach(r => {
        if (r.perfil?.nombre) usuariosUnicos.add(r.perfil.nombre);
      });
    });

    if (totalPreguntasElement) totalPreguntasElement.textContent = totalPreguntas;
    if (totalRespuestasElement) totalRespuestasElement.textContent = totalRespuestas;
    if (usuariosActivosElement) usuariosActivosElement.textContent = usuariosUnicos.size;
  }

  function formatearFechaAmigable(fecha) {
    if (!fecha) return '';
    const d = new Date(fecha);
    const ahora = new Date();
    const diffMs = ahora - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Hace un momento';
    if (diffMins < 60) return `Hace ${diffMins} min`;
    if (diffHours < 24) return `Hace ${diffHours} h`;
    if (diffDays < 7) return `Hace ${diffDays} días`;

    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  // CARGAR MENTORIAS
  async function cargarMentorias() {
    if(!mentoriasDiv) return;
    mentoriasDiv.innerHTML = '<div class="loading-state"><i class="fas fa-spinner fa-spin"></i><p>Cargando mentorías...</p></div>';
    
    try {
      const { data, error } = await supabase
        .from('mentoria')
        .select(`
          *,
          perfil:usuario_id ( nombre, foto ),
          respuestas_mentoria (
            *,
            perfil:usuario_id ( nombre, foto )
          )
        `)
        .order('fecha_creacion', { ascending: false });

      if (error) throw error;

      todasLasMentorias = data || [];
      actualizarEstadisticas();

      if (!data || data.length === 0) {
        mentoriasDiv.innerHTML = '<div class="empty-state">No hay preguntas aún. ¡Sé el primero en publicar!</div>';
        return;
      }

      renderizarMentorias(data);
    } catch (error) {
      mentoriasDiv.innerHTML = `<div class="empty-state">Error: ${error.message}</div>`;
    }
  }

  function renderizarMentorias(mentorias) {
    if(!mentoriasDiv) return;
    mentoriasDiv.innerHTML = '';
    
    if (!mentorias || mentorias.length === 0) {
      mentoriasDiv.innerHTML = '<div class="empty-state">No se encontraron resultados.</div>';
      return;
    }
    
    mentorias.forEach(mentoria => {
      const el = crearElementoMentoria(mentoria);
      mentoriasDiv.appendChild(el);
    });

    agregarListenersResponder();
    agregarListenersAcordeon();
  }

  // EXTRAER ID DE YOUTUBE
  function extraerYoutubeId(url) {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[7].length === 11) ? match[7] : null;
  }

  function detectarEnlaceYoutube(texto) {
    const urlRegex = /(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/g;
    const match = urlRegex.exec(texto);
    return match ? match[0] : null;
  }

  function limpiarDescripcionYoutube(texto) {
    const urlRegex = /(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})(\S*)?/g;
    return texto.replace(urlRegex, '').trim();
  }

  // CREAR ELEMENTO MENTORIA
  function crearElementoMentoria(mentoria) {
    const div = document.createElement('div');
    div.className = 'mentoria';
    div.setAttribute('data-mentoria-id', mentoria.id);
    
    const avatarAutor = mentoria.perfil?.foto || '../images/anonimo.jpeg';
    const nombreAutor = mentoria.perfil?.nombre || 'Desconocido';
    
    const youtubeUrl = detectarEnlaceYoutube(mentoria.descripcion);
    const youtubeId = youtubeUrl ? extraerYoutubeId(youtubeUrl) : null;
    
    const descripcionLimpia = limpiarDescripcionYoutube(mentoria.descripcion);
    
    let mediaHtml = '';
    
    if (mentoria.fotopre) {
      mediaHtml = `<div class="mentoria-imagen">
             <img src="${mentoria.fotopre}" onclick="window.MentoriaApp.abrirModalImagen('${mentoria.fotopre}')">
           </div>`;
      
      if (youtubeUrl) {
        mediaHtml += `<div class="youtube-link-container">
          <a href="${youtubeUrl}" target="_blank" rel="noopener noreferrer" class="youtube-text-link">
            <i class="fab fa-youtube"></i> Ver video en YouTube
          </a>
        </div>`;
      }
    } 
    else if (youtubeId) {
      mediaHtml = `
        <div class="youtube-preview" onclick="window.open('${youtubeUrl}', '_blank')">
          <img src="https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg" class="youtube-thumbnail">
          <div class="youtube-play-button">
            <i class="fab fa-youtube"></i>
          </div>
        </div>
      `;
    }
    
    const respuestas = mentoria.respuestas_mentoria?.sort((a,b) => new Date(a.fecha_respuesta) - new Date(b.fecha_respuesta)) || [];

    const listaRespuestasHtml = respuestas.length > 0 
      ? respuestas.map(r => {
          const imgRes = r.fotores 
            ? `<div class="respuesta-imagen">
                 <img src="${r.fotores}" onclick="window.MentoriaApp.abrirModalImagen('${r.fotores}')">
               </div>` 
            : '';
            
          const avatar = r.perfil?.foto || '../images/anonimo.jpeg';
          const nombre = r.perfil?.nombre || 'Anónimo';

          return `
            <div class="respuesta">
              <img src="${avatar}" class="respuesta-avatar">
              <div class="respuesta-content">
                <div>
                  <span class="respuesta-autor">${nombre}</span>
                  <span class="respuesta-fecha">${formatearFechaAmigable(r.fecha_respuesta)}</span>
                </div>
                <div class="respuesta-texto">${r.respuesta}</div>
                ${imgRes}
              </div>
            </div>
          `;
        }).join('')
      : '<div class="empty-state">Sé el primero en responder.</div>';

    const botonToggleHtml = respuestas.length > 0
      ? `<button class="btn-toggle-respuestas" data-id="${mentoria.id}">Ver ${respuestas.length} respuesta(s)</button>`
      : '';

    div.innerHTML = `
      <div class="mentoria-header-user">
        <img src="${avatarAutor}" class="mentoria-avatar">
        <div class="mentoria-user-info">
          <span class="mentoria-autor">${nombreAutor}</span>
          <span class="mentoria-fecha">${formatearFechaAmigable(mentoria.fecha_creacion)}</span>
        </div>
      </div>

      <div class="mentoria-header">
        <h3 class="mentoria-titulo">${mentoria.titulo}</h3>
      </div>
      
      <div class="mentoria-body">${descripcionLimpia}</div>
      ${mediaHtml}
      
      <div class="respuestas-seccion">
        ${botonToggleHtml}

        <div class="respuestas-contenedor" id="respuestas-${mentoria.id}">
          ${listaRespuestasHtml}
        </div>

        <div class="formulario-respuesta">
          <textarea data-mentoria-id="${mentoria.id}" placeholder="Escribe tu respuesta..."></textarea>
          
          <div class="botones-accion">
            <div style="display: flex; align-items: center; gap: 10px;">
              <input type="file" data-mentoria-id="${mentoria.id}" class="foto-res-input" accept="image/*" style="display: none;">
              <button type="button" class="btn-adjuntar" data-mentoria-id="${mentoria.id}" title="Adjuntar imagen">
                <i class="fas fa-image"></i>
              </button>
              <div class="preview-res" data-mentoria-id="${mentoria.id}"></div>
            </div>
            <button data-mentoria-id="${mentoria.id}" class="btnResponder">Responder</button>
          </div>
        </div>
      </div>
    `;
    
    return div;
  }

  // ACORDEON
  function agregarListenersAcordeon() {
    document.querySelectorAll('.btn-toggle-respuestas').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-id');
        const contenedor = document.getElementById(`respuestas-${id}`);
        
        if (contenedor.style.display === 'block') {
          contenedor.style.display = 'none';
          btn.textContent = `Ver respuesta(s)`;
        } else {
          contenedor.style.display = 'block';
          btn.textContent = `Ocultar respuestas`;
        }
      };
    });
  }

  // LISTENERS RESPONDER
  function agregarListenersResponder() {
    document.querySelectorAll('.btn-adjuntar').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-mentoria-id');
        document.querySelector(`.foto-res-input[data-mentoria-id="${id}"]`).click();
      };
    });

    document.querySelectorAll('.foto-res-input').forEach(input => {
      input.addEventListener('change', (e) => {
        const id = input.getAttribute('data-mentoria-id');
        const file = e.target.files[0];
        const preview = document.querySelector(`.preview-res[data-mentoria-id="${id}"]`);
        
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            preview.innerHTML = `
              <div style="position: relative; display: inline-block;">
                <img src="${ev.target.result}" style="width: 80px; height: 80px; object-fit: cover; border-radius: 8px;">
                <button type="button" class="btn-eliminar-res" style="position: absolute; top:-5px; right:-5px; background: #c8102e; color: white; border-radius: 50%; border:none; cursor: pointer; width: 20px; height: 20px; font-size:12px;">×</button>
              </div>`;
            
            preview.querySelector('.btn-eliminar-res').onclick = () => {
              input.value = '';
              preview.innerHTML = '';
            };
          };
          reader.readAsDataURL(file);
        }
      });
    });

    document.querySelectorAll('.btnResponder').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-mentoria-id');
        const textarea = document.querySelector(`textarea[data-mentoria-id="${id}"]`);
        const respuesta = textarea.value.trim();
        const fotoInput = document.querySelector(`.foto-res-input[data-mentoria-id="${id}"]`);
        
        if (!respuesta && !fotoInput.files.length) {
          alert('Escribe algo o adjunta una imagen');
          return;
        }

        btn.disabled = true;
        btn.textContent = 'Enviando...';
        
        try {
          let fotoUrl = null;
          if (fotoInput.files.length > 0) {
            fotoUrl = await subirImagen(fotoInput.files[0], 'mentor-res');
          }
          
          const { error } = await supabase.from('respuestas_mentoria').insert([{ 
            mentoria_id: id, 
            usuario_id: usuarioId, 
            respuesta, 
            fotores: fotoUrl
          }]);
          
          if (error) throw error;
          
          textarea.value = '';
          fotoInput.value = '';
          document.querySelector(`.preview-res[data-mentoria-id="${id}"]`).innerHTML = '';
          
          await cargarMentorias();
          
          setTimeout(() => {
            const toggle = document.querySelector(`.btn-toggle-respuestas[data-id="${id}"]`);
            if (toggle && toggle.textContent.includes('Ver')) {
              toggle.click();
            }
          }, 300);
          
        } catch (error) {
          alert('Error: ' + error.message);
        } finally {
          btn.disabled = false;
          btn.textContent = 'Responder';
        }
      };
    });
  }

  // BUSQUEDA
  function configurarBusqueda() {
    if (buscarInput) {
      buscarInput.addEventListener('input', (e) => {
        const termino = e.target.value.toLowerCase();
        const filtradas = todasLasMentorias.filter(m => 
          m.titulo.toLowerCase().includes(termino) || 
          m.descripcion.toLowerCase().includes(termino)
        );
        renderizarMentorias(filtradas);
      });
    }
  }

  // PUBLICAR PREGUNTA
  async function publicarMentoria() {
    const titulo = tituloInput.value.trim();
    const descripcion = descripcionInput.value.trim();
    
    if (!titulo) {
      alert('El título es obligatorio');
      return;
    }
    if (titulo.length < 5) {
      alert('El título debe tener al menos 5 caracteres');
      return;
    }
    if (!descripcion) {
      alert('La descripción es obligatoria');
      return;
    }

    btnPublicar.disabled = true;
    btnPublicar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publicando...';
    
    try {
      let fotoUrl = null;
      
      if (fotoPreInput.files && fotoPreInput.files.length > 0) {
        fotoUrl = await subirImagen(fotoPreInput.files[0], 'mentor-pre');
      }

      const { error } = await supabase.from('mentoria').insert([{ 
        usuario_id: usuarioId,
        titulo, 
        descripcion, 
        fotopre: fotoUrl
      }]);
      
      if (error) throw error;
      
      tituloInput.value = '';
      descripcionInput.value = '';
      fotoPreInput.value = '';
      if(previewPre) previewPre.innerHTML = '';
      
      if(modal) modal.style.display = 'none';
      await cargarMentorias();
      
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      btnPublicar.disabled = false;
      btnPublicar.innerHTML = '<i class="fas fa-paper-plane"></i> Publicar';
    }
  }

  // MODAL IMAGEN
  function abrirModalImagen(src) {
    let modalImg = document.getElementById('modal-imagen');
    if (!modalImg) {
      modalImg = document.createElement('div');
      modalImg.id = 'modal-imagen';
      modalImg.onclick = () => modalImg.style.display = 'none';
      document.body.appendChild(modalImg);
    }
    modalImg.innerHTML = `<img src="${src}">`;
    modalImg.style.display = 'flex';
  }

  // INICIALIZACION
  function inicializar() {
    // Referencias DOM
    modal = document.getElementById('modal-publicar');
    btnAbrirModal = document.getElementById('btn-abrir-modal');
    btnCerrarModal = document.getElementById('btn-cerrar-modal');
    btnPublicar = document.getElementById('btn-publicar');
    btnAdjuntarFoto = document.getElementById('btn-adjuntar-foto');
    tituloInput = document.getElementById('titulo');
    descripcionInput = document.getElementById('descripcion');
    fotoPreInput = document.getElementById('foto-pre');
    previewPre = document.getElementById('preview-pre');
    mentoriasDiv = document.getElementById('mentorias');
    buscarInput = document.getElementById('buscar');
    btnVolver = document.getElementById('btn-volver');
    
    totalPreguntasElement = document.getElementById('total-preguntas');
    totalRespuestasElement = document.getElementById('total-respuestas');
    usuariosActivosElement = document.getElementById('usuarios-activos');

    // Configurar listeners
    configurarModal();
    configurarBusqueda();

    if(btnPublicar) btnPublicar.onclick = publicarMentoria;

    if (btnVolver) {
      btnVolver.addEventListener('click', () => {
        window.location.href = '../perfil.html';
      });
    }

    validarSesion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  // API Publica
  window.MentoriaApp = {
    eliminarPreviewPre: eliminarPreviewPre,
    abrirModalImagen: abrirModalImagen
  };

})();