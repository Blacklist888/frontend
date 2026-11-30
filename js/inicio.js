import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ'; 

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  }
});

// ==============================
// 📦 REFERENCIAS DOM
// ==============================
const form = document.getElementById('perfil-form');
const message = document.getElementById('message');
const campos = ["nombre", "edad", "genero", "carrera", "sede", "descripcion", "interes"];

// ===============================
// 🎨 MODAL DE CARGANDO
// ===============================
function createLoadingModal() {
  const modal = document.createElement('div');
  modal.id = 'loading-modal';
  modal.className = 'loading-modal';
  modal.innerHTML = `
    <div class="loading-content">
      <div class="loading-icon" id="loading-icon"></div>
      <div class="loading-text" id="loading-text">Cargando...</div>
      <div class="loading-subtext" id="loading-subtext"></div>
    </div>
  `;
  
  document.body.appendChild(modal);
  setTimeout(() => modal.classList.add('show'), 10);
  return modal;
}

function updateModalState(state, text, subtext = '') {
  const modal = document.getElementById('loading-modal');
  if (!modal) return;
  
  const icon = document.getElementById('loading-icon');
  const textEl = document.getElementById('loading-text');
  const subtextEl = document.getElementById('loading-subtext');
  
  textEl.textContent = text;
  subtextEl.textContent = subtext;
  
  // SVG según el estado
  if (state === 'loading') {
    icon.innerHTML = `
      <svg class="spinner" viewBox="0 0 50 50">
        <circle cx="25" cy="25" r="20" fill="none" stroke="#3b82f6" stroke-width="4" stroke-dasharray="31.4 31.4" stroke-linecap="round"/>
      </svg>
    `;
  } else if (state === 'success') {
    icon.innerHTML = `
      <svg viewBox="0 0 50 50">
        <circle class="success-circle" cx="25" cy="25" r="20" fill="none" stroke="#10b981" stroke-width="4"/>
        <path class="success-checkmark" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M14 25l7 7 14-14"/>
      </svg>
    `;
    textEl.style.color = '#10b981';
  } else if (state === 'error') {
    icon.innerHTML = `
      <svg viewBox="0 0 50 50">
        <circle class="success-circle" cx="25" cy="25" r="20" fill="none" stroke="#ef4444" stroke-width="4"/>
        <path class="error-x" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round" d="M17 17l16 16M33 17L17 33"/>
      </svg>
    `;
    textEl.style.color = '#ef4444';
  } else if (state === 'saving') {
    icon.innerHTML = `
      <svg viewBox="0 0 50 50">
        <circle cx="25" cy="25" r="20" fill="none" stroke="#8b5cf6" stroke-width="4" opacity="0.3"/>
        <path class="spinner" fill="none" stroke="#8b5cf6" stroke-width="4" stroke-linecap="round" stroke-dasharray="31.4 94.2" d="M25,5 A20,20 0 0,1 45,25"/>
      </svg>
    `;
    textEl.style.color = '#8b5cf6';
  }
}

function showLoadingModal(state = 'loading', text = 'Cargando...', subtext = '') {
  let modal = document.getElementById('loading-modal');
  
  if (!modal) {
    modal = createLoadingModal();
  }
  
  updateModalState(state, text, subtext);
  modal.style.display = 'flex';
  setTimeout(() => modal.classList.add('show'), 10);
}

function hideLoadingModal(delay = 0) {
  const modal = document.getElementById('loading-modal');
  if (!modal) return;
  
  setTimeout(() => {
    modal.classList.remove('show');
    setTimeout(() => {
      modal.style.display = 'none';
      modal.remove();
    }, 300);
  }, delay);
}

// ==============================
// 🧩 FUNCIÓN MENSAJES (Mantener compatibilidad)
// ==============================
function showMessage(text, color = 'black') {
  if (message) {
    message.textContent = text;
    message.style.color = color;
  } else {
    console.log(text);
  }
}

// ==============================
// 🛡️ LÓGICA PRINCIPAL (Carga y Guardado)
// ==============================
let userId = null;

window.addEventListener('DOMContentLoaded', async () => {
  // Mostrar modal de cargando mientras verifica sesión
  showLoadingModal('loading', 'Verificando sesión...', 'Un momento por favor');

  // 1. Verificar Usuario Autenticado
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    updateModalState('error', 'Sesión no encontrada', 'Redirigiendo al login...');
    setTimeout(() => {
      window.location.href = 'index.html';
    }, 2000);
    return;
  }

  userId = session.user.id;

  // 2. Cargar datos si ya existen (Autocompletar perfil)
  await cargarDatosExistentes();
  
  // Ocultar modal después de cargar
  hideLoadingModal(500);
});


async function cargarDatosExistentes() {
  const { data, error } = await supabase
    .from('perfil')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('Error al cargar perfil:', error);
    return;
  }

  if (data) {
    console.log("Perfil encontrado, cargando datos...");
    // Rellenar los inputs automáticamente
    campos.forEach(campo => {
      const input = document.getElementById(campo);
      if (input && data[campo]) {
        input.value = data[campo];
      }
    });

    // Ajuste visual para el select de género
    const generoSelect = document.getElementById('genero');
    if (data.genero) {
      generoSelect.classList.add('has-value');
    }
  }
}

// ==============================
// 💾 GUARDAR PERFIL
// ==============================
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!userId) {
      showLoadingModal('error', 'Error de sesión', 'Por favor recarga la página');
      hideLoadingModal(2500);
      return;
    }

    // Validar campos obligatorios
    const nombre = document.getElementById('nombre').value.trim();
    const edad = document.getElementById('edad').value.trim();
    const genero = document.getElementById('genero').value;
    const carrera = document.getElementById('carrera').value;

    if (!nombre || !edad || !genero || !carrera) {
      showLoadingModal('error', 'Campos incompletos', 'Por favor completa todos los campos obligatorios');
      hideLoadingModal(2500);
      return;
    }

    // Mostrar modal de guardando
    showLoadingModal('saving', 'Guardando perfil...', 'Por favor espera un momento');

    // 1. Recolectar datos del formulario
    const perfilData = {
      id: userId,
      fecha_actualizacion: new Date()
    };

    campos.forEach(campo => {
      const input = document.getElementById(campo);
      if (input) {
        perfilData[campo] = (campo === "edad") ? parseInt(input.value) : input.value;
      }
    });

    // 2. Enviar a Supabase (UPSERT)
    const { error } = await supabase
      .from('perfil')
      .upsert(perfilData);

    if (error) {
      console.error('Error:', error);
      updateModalState('error', 'Error al guardar', error.message);
      hideLoadingModal(3000);
    } else {
      updateModalState('success', '¡Perfil guardado!', 'Redirigiendo a tu perfil...');
      
      // Redirigir tras guardar
      setTimeout(() => {
        window.location.href = 'perfil.html';
      }, 1500);
    }
  });
}

// ==============================
// 🎨 ESTÉTICA SELECT
// ==============================
const generoSelect = document.getElementById('genero');
if (generoSelect) {
  generoSelect.addEventListener('change', function() {
    if (this.value === '') {
      this.classList.remove('has-value');
    } else {
      this.classList.add('has-value');
    }
  });
}