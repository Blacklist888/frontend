import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";


// encapsulado
(function() {
  'use strict'; // Modo estricto 
  
  // NO accesibles desde consola
  const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ';
  
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  let usuarioId = null;
  const mensajesMostrados = new Set();
  const perfilCache = new Map();
  let mensajesArray = [];

  // sesion
  async function validarSesion() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Debes iniciar sesión');
      window.location.href = '../login.html';
      return;
    }
    usuarioId = session.user.id;
    
    cargarMensajes();
    escucharMensajesTiempoReal();
  }

  // optimizacion cache
  async function obtenerDatosPerfil(id) {
    if (perfilCache.has(id)) return perfilCache.get(id);

    const { data, error } = await supabase
      .from('perfil')
      .select('nombre, foto')
      .eq('id', id)
      .single();

    const perfil = {
      nombre: data?.nombre || "Anónimo",
      foto: data?.foto || "../images/anonimo.jpeg"
    };

    if (!error) perfilCache.set(id, perfil);
    return perfil;
  }

  // =logica de chat
  async function enviarMensaje() {
    const mensajeInput = document.getElementById("mensaje-input");
    const enviarBtn = document.getElementById("enviar-mensaje");
    
    const contenido = mensajeInput.value.trim();
    if (!contenido) return;

    mensajeInput.disabled = true;
    enviarBtn.disabled = true;

    try {
      const { error } = await supabase.from("chat_global").insert([{ 
        usuario_id: usuarioId, 
        mensaje: contenido 
      }]);

      if (error) throw error;
      
      mensajeInput.value = "";
      
    } catch (error) {
      console.error("Error envío:", error);
      alert("No se pudo enviar el mensaje");
    } finally {
      mensajeInput.disabled = false;
      enviarBtn.disabled = false;
      mensajeInput.focus();
    }
  }

  // extras
  function debenAgruparse(msgAnterior, msgActual) {
    if (!msgAnterior || !msgActual) return false;
    if (msgAnterior.usuario_id !== msgActual.usuario_id) return false;
    
    const tiempoAnterior = new Date(msgAnterior.creado_en);
    const tiempoActual = new Date(msgActual.creado_en);
    const diferencia = tiempoActual - tiempoAnterior;
    
    return diferencia < 300000; // 5 minutos
  }

  async function mostrarMensaje(msg, opciones = {}) {
    if (mensajesMostrados.has(msg.id)) return;
    mensajesMostrados.add(msg.id);

    const mensajesDiv = document.getElementById("mensajes");
    const div = document.createElement("div");
    const esPropio = msg.usuario_id === usuarioId;
    div.classList.add("mensaje", esPropio ? "propio" : "otro");
    div.dataset.messageId = msg.id;
    div.dataset.usuarioId = msg.usuario_id;
    div.dataset.createdAt = msg.creado_en;

    const mostrarCabecera = opciones.mostrarCabecera !== false;

    // Hora Perú (-5h)
    const fecha = new Date(msg.creado_en);
    const peruTime = new Date(fecha.getTime() - (5 * 60 * 60 * 1000));
    const horaFormateada = peruTime.toLocaleTimeString('es-PE', { 
      hour: '2-digit', 
      minute: '2-digit', 
      hour12: false 
    });

    if (esPropio) {
      div.innerHTML = `
        <div class="mensaje-contenido">
          <div class="texto-mensaje">
            <span class="mensaje-text">${escapeHtml(msg.mensaje)}</span>
            <small>${horaFormateada}</small>
          </div>
        </div>
      `;
    } else {
      const perfil = await obtenerDatosPerfil(msg.usuario_id);
      
      if (mostrarCabecera) {
        div.innerHTML = `
          <img src="${perfil.foto}" class="foto-perfil" onerror="this.src='../images/anonimo.jpeg'">
          <div class="mensaje-contenido">
            <div class="nombre-usuario">${perfil.nombre}</div>
            <div class="texto-mensaje">
              <span class="mensaje-text">${escapeHtml(msg.mensaje)}</span>
              <small>${horaFormateada}</small>
            </div>
          </div>
        `;
      } else {
        div.innerHTML = `
          <div class="foto-perfil-spacer"></div>
          <div class="mensaje-contenido">
            <div class="texto-mensaje">
              <span class="mensaje-text">${escapeHtml(msg.mensaje)}</span>
              <small>${horaFormateada}</small>
            </div>
          </div>
        `;
      }
    }

    mensajesDiv.appendChild(div);
    mensajesDiv.scrollTop = mensajesDiv.scrollHeight;
  }

  // carga
  async function cargarMensajes() {
    const { data, error } = await supabase
      .from("chat_global")
      .select("*")
      .order("creado_en", { ascending: false })
      .limit(50);

    if (!error && data) {
      mensajesArray = data.reverse();
      
      for (let i = 0; i < mensajesArray.length; i++) {
        const msgActual = mensajesArray[i];
        const msgAnterior = i > 0 ? mensajesArray[i - 1] : null;
        const mostrarCabecera = !debenAgruparse(msgAnterior, msgActual);
        
        await mostrarMensaje(msgActual, { mostrarCabecera });
      }
    }
  }

  // realtime
  function escucharMensajesTiempoReal() {
    supabase
      .channel('chat_global_channel')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_global' },
        async payload => {
          const nuevoMensaje = payload.new;
          const ultimoMensaje = mensajesArray[mensajesArray.length - 1];
          const mostrarCabecera = !debenAgruparse(ultimoMensaje, nuevoMensaje);
          
          mensajesArray.push(nuevoMensaje);
          await mostrarMensaje(nuevoMensaje, { mostrarCabecera });
        }
      )
      .subscribe();
  }

  // gelpers
  function escapeHtml(text) {
    if (!text) return "";
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // inicializacion
  function inicializar() {
    const mensajeInput = document.getElementById("mensaje-input");
    const enviarBtn = document.getElementById("enviar-mensaje");

    if (!mensajeInput || !enviarBtn) {
      console.error("Elementos del DOM no encontrados");
      return;
    }

    enviarBtn.addEventListener("click", enviarMensaje);
    mensajeInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") enviarMensaje();
    });

    validarSesion();
  }

  // Esperar a que el DOM esté listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializar);
  } else {
    inicializar();
  }

  // ==========================================
  // 🔓 API PÚBLICA (solo si necesitas exponer algo)
  // ==========================================
  // Descomenta solo si necesitas acceso desde otros scripts
  /*
  window.ChatApp = {
    // Exponer solo funciones públicas necesarias
    logout: async () => {
      await supabase.auth.signOut();
      window.location.href = '../login.html';
    }
  };
  */

})(); // ← Fin del IIFE 