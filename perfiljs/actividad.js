import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

// Encapsulacion 
(function() {
  'use strict';
  
  // no visibles
  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ'; 

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  let usuarioId = null;
  let fotoSeleccionada = null;

  // Validacion de sesion activa
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Debes iniciar sesión');
      window.location.href = '../login.html';
      return;
    }
    usuarioId = session.user.id;
    cargarEventos();
  }

  // Inicializacion de modales y elementos del DOM
  function inicializarModales() {
    const modalCrear = document.getElementById("modal-crear");
    const modalConfirmacion = document.getElementById("modal-confirmacion");
    const modalDetalle = document.getElementById("modal-detalle");
    const btnCrearEvento = document.getElementById("btn-crear-evento");
    const btnCrear = document.getElementById("crear-evento");
    const closeCrear = document.getElementById("close-crear");
    const uploadArea = document.getElementById("upload-area");
    const inputFoto = document.getElementById("input-foto");
    const previewContainer = document.getElementById("preview-container");
    const previewImage = document.getElementById("preview-image");
    const removeImageBtn = document.getElementById("remove-image");

    // Abrir modal de creacion
    btnCrearEvento.addEventListener("click", () => {
      modalCrear.classList.add("active");
      limpiarFormulario();
    });

    // Cerrar modal de creacion
    closeCrear.addEventListener("click", () => {
      modalCrear.classList.remove("active");
    });

    // Cerrar modales al hacer click fuera del contenido
    modalCrear.addEventListener("click", (e) => {
      if (e.target === modalCrear) {
        modalCrear.classList.remove("active");
      }
    });

    modalDetalle.addEventListener("click", (e) => {
      if (e.target === modalDetalle) {
        modalDetalle.classList.remove("active");
      }
    });

    modalConfirmacion.addEventListener("click", (e) => {
      if (e.target === modalConfirmacion) {
        modalConfirmacion.classList.remove("active");
      }
    });

    // Activar input de archivo al hacer click en el area de carga
    uploadArea.addEventListener("click", () => {
      inputFoto.click();
    });

    // Manejo de seleccion de archivo
    inputFoto.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          alert("La imagen no debe superar 5MB");
          return;
        }
        
        if (!file.type.startsWith('image/')) {
          alert("Solo se permiten archivos de imagen");
          return;
        }

        fotoSeleccionada = file;
        mostrarVistaPrevia(file);
      }
    });

    // Eliminar imagen seleccionada
    removeImageBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      fotoSeleccionada = null;
      inputFoto.value = '';
      previewContainer.style.display = 'none';
      uploadArea.style.display = 'flex';
      previewImage.src = '';
    });

    // Evento para crear evento
    btnCrear.addEventListener("click", crearEvento);
  }

  // Mostrar preview de imagen seleccionada
  function mostrarVistaPrevia(file) {
    const previewImage = document.getElementById("preview-image");
    const uploadArea = document.getElementById("upload-area");
    const previewContainer = document.getElementById("preview-container");

    const reader = new FileReader();
    reader.onload = (e) => {
      previewImage.src = e.target.result;
      uploadArea.style.display = 'none';
      previewContainer.style.display = 'block';
    };
    reader.readAsDataURL(file);
  }

  // Limpiar todos los campos del formulario
  function limpiarFormulario() {
    const previewContainer = document.getElementById("preview-container");
    const uploadArea = document.getElementById("upload-area");
    const previewImage = document.getElementById("preview-image");
    const inputFoto = document.getElementById("input-foto");

    document.getElementById("titulo").value = "";
    document.getElementById("descripcion").value = "";
    document.getElementById("fecha").value = "";
    document.getElementById("hora").value = "";
    fotoSeleccionada = null;
    inputFoto.value = '';
    previewContainer.style.display = 'none';
    uploadArea.style.display = 'flex';
    previewImage.src = '';
  }

  // Crear nuevo evento academico
  async function crearEvento() {
    const titulo = document.getElementById("titulo").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();
    const fecha = document.getElementById("fecha").value;
    const hora = document.getElementById("hora").value;

    if (!titulo || !fecha || !hora) {
      alert("Completa todos los campos obligatorios.");
      return;
    }

    const fechaInicio = new Date(`${fecha}T${hora}:00`);
    const fechaFin = new Date(fechaInicio.getTime() + 2 * 60 * 60 * 1000);

    let fotoUrl = null;

    // Subir foto si fue seleccionada
    if (fotoSeleccionada) {
      const nombreArchivo = `${Date.now()}_${fotoSeleccionada.name}`;
      const { data: uploadData, error: uploadError } = await supabase
        .storage
        .from('foto-evento')
        .upload(nombreArchivo, fotoSeleccionada, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.error("Error al subir imagen:", uploadError);
        alert("Error al subir la imagen: " + uploadError.message);
        return;
      }

      // Obtener URL publica de la imagen
      const { data: urlData } = supabase
        .storage
        .from('foto-evento')
        .getPublicUrl(nombreArchivo);

      fotoUrl = urlData.publicUrl;
    }

    const { error } = await supabase
      .from("evento_academico")
      .insert([{
        titulo,
        descripcion,
        fecha_inicio: fechaInicio.toISOString(),
        fecha_fin: fechaFin.toISOString(),
        creado_por: usuarioId,
        fotoevento: fotoUrl
      }]);

    if (error) {
      console.error("Error al crear evento:", error);
      alert("Error al crear el evento: " + error.message);
    } else {
      const modalCrear = document.getElementById("modal-crear");
      const modalConfirmacion = document.getElementById("modal-confirmacion");

      modalCrear.classList.remove("active");
      limpiarFormulario();
      modalConfirmacion.classList.add("active");
      
      setTimeout(() => {
        modalConfirmacion.classList.remove("active");
      }, 2000);
      
      cargarEventos();
    }
  }

  // Mostrar detalle completo de un evento
  function mostrarDetalleEvento(evento) {
    const modalDetalle = document.getElementById("modal-detalle");
    const fechaInicio = new Date(evento.fecha_inicio);
    const fechaTexto = fechaInicio.toLocaleString("es-PE", {
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit'
    });

    document.getElementById("detalle-titulo").textContent = evento.titulo;
    document.getElementById("detalle-fecha").textContent = fechaTexto;
    document.getElementById("detalle-descripcion").textContent = evento.descripcion || "Sin descripción";
    
    // Configurar imagen si existe
    const detalleImagen = document.getElementById("detalle-imagen");
    const detalleImagenImg = document.getElementById("detalle-imagen-img");
    
    if (evento.fotoevento) {
      detalleImagenImg.src = evento.fotoevento;
      detalleImagen.style.display = 'flex';
      
      // Permitir ver imagen en tamaño completo
      detalleImagen.onclick = (e) => {
        e.stopPropagation();
        abrirModalImagen(evento.fotoevento);
      };
    } else {
      detalleImagen.style.display = 'none';
    }
    
    modalDetalle.classList.add("active");
  }

  // Cargar lista de eventos proximos
  async function cargarEventos() {
    const eventosLista = document.getElementById("eventos-lista");
    const misEventosDiv = document.getElementById("mis-eventos");

    eventosLista.innerHTML = "<p style='color:white;text-align:center;'>Cargando eventos...</p>";
    misEventosDiv.innerHTML = "";

    const ahora = new Date().toISOString();

    const { data, error } = await supabase
      .from("evento_academico")
      .select("*")
      .gte("fecha_fin", ahora)
      .order("fecha_inicio", { ascending: true });

    if (error) {
      eventosLista.innerHTML = "<p>Error al cargar eventos.</p>";
      console.error("Error:", error);
      return;
    }

    eventosLista.innerHTML = "";
    
    if (data.length === 0) {
      eventosLista.innerHTML = "<p style='color:#ccc; text-align:center;'>No hay eventos próximos.</p>";
    }

    for (const evento of data) {
      const div = document.createElement("div");
      div.className = "grupo";
      div.style.cursor = "pointer";

      const fechaInicio = new Date(evento.fecha_inicio);
      const fechaTexto = fechaInicio.toLocaleString("es-PE", {
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric', 
        hour: '2-digit', 
        minute: '2-digit'
      });

      let imagenHTML = '';
      if (evento.fotoevento) {
        imagenHTML = `
          <div class="evento-imagen">
            <img src="${evento.fotoevento}" alt="${evento.titulo}">
          </div>
        `;
      }

      div.innerHTML = `
        <div class="grupo-contenido">
          <h3>${evento.titulo}</h3>
          <p>${evento.descripcion || "Sin descripción"}</p>
          <small>📅 ${fechaTexto}</small>
        </div>
        ${imagenHTML}
      `;
      div.addEventListener("click", () => mostrarDetalleEvento(evento));
      
      eventosLista.appendChild(div);

      // Agregar a mis eventos si el usuario es el creador
      if (evento.creado_por === usuarioId) {
        const btn = document.createElement("button");
        btn.textContent = `📅 ${evento.titulo}`;
        btn.style = "display:block; width:100%; padding:12px; margin-bottom:8px; background:rgba(0,170,255,0.2); color:white; border:1px solid var(--color-primary); border-radius:6px; text-align:left; cursor:pointer; transition: all 0.3s ease; font-size:0.9rem;";
        
        btn.addEventListener("mouseenter", () => {
          btn.style.background = "rgba(0,170,255,0.3)";
          btn.style.paddingLeft = "16px";
        });
        
        btn.addEventListener("mouseleave", () => {
          btn.style.background = "rgba(0,170,255,0.2)";
          btn.style.paddingLeft = "12px";
        });
        
        btn.addEventListener("click", () => mostrarDetalleEvento(evento));
        misEventosDiv.appendChild(btn);
      }
    }
    
    if(misEventosDiv.innerHTML === "") {
      misEventosDiv.innerHTML = "<p style='color:#ccc; font-size:0.9em; text-align:center; padding:20px;'>No tienes eventos activos.</p>";
    }
  }

  // Crear estructura del modal de imagen completa
  function crearModalImagen() {
    const modalHTML = `
      <div id="modal-imagen" class="modal-imagen-overlay">
        <div class="modal-imagen-contenido">
          <img id="modal-imagen-img" src="" alt="Imagen completa">
        </div>
        <div class="modal-imagen-close" id="modal-imagen-close-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Cerrar con el boton X
    document.getElementById('modal-imagen-close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      cerrarModalImagen();
    });
    
    // Cerrar al hacer click en el fondo
    document.getElementById('modal-imagen').addEventListener('click', (e) => {
      if (e.target.id === 'modal-imagen') {
        cerrarModalImagen();
      }
    });
  }

  // Abrir modal con imagen en tamaño completo
  function abrirModalImagen(urlImagen) {
    const modal = document.getElementById('modal-imagen');
    const img = document.getElementById('modal-imagen-img');
    
    if (!modal) {
      crearModalImagen();
      setTimeout(() => abrirModalImagen(urlImagen), 100);
      return;
    }
    
    img.src = urlImagen;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  // Cerrar modal de imagen completa
  function cerrarModalImagen() {
    const modal = document.getElementById('modal-imagen');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  // Cerrar modal con tecla ESC
  function configurarEventosTeclado() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        cerrarModalImagen();
      }
    });
  }

  // Inicializacion principal
  function inicializar() {
    inicializarModales();
    configurarEventosTeclado();
    validarSesion();
  }

  // Esperar a que el DOM este listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  // API publica - funciones expuestas necesarias
  // Actualmente no se requiere exponer funciones publicas
  // ya que todas las interacciones se manejan via event listeners internos

})();