import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ';

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

// ===============================
// DOM
// ===============================
const form = document.getElementById('login-form');
const message = document.getElementById('message');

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
  } else if (state === 'connection') {
    icon.innerHTML = `
      <svg viewBox="0 0 50 50">
        <circle cx="25" cy="25" r="20" fill="none" stroke="#8b5cf6" stroke-width="4" stroke-dasharray="5 5">
          <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="2s" repeatCount="indefinite"/>
        </circle>
        <circle cx="25" cy="25" r="3" fill="#8b5cf6">
          <animate attributeName="opacity" values="1;0.3;1" dur="1.5s" repeatCount="indefinite"/>
        </circle>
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

// ===============================
// MENSAJES (MANTENER COMPATIBILIDAD)
// ===============================
function showMessage(text, color = 'red') {
  if (message) {
    message.textContent = text;
    message.style.color = color;
    message.style.display = 'block';
    message.style.textAlign = 'center';
    message.style.marginTop = '10px';
  } else {
    console.log(text);
  }
}

// ===============================
// 🔌 VERIFICAR CONEXIÓN
// ===============================
async function checkConnection() {
    showLoadingModal('connection', 'Conectando con el servidor...', 'Verificando disponibilidad');

    try {
        const { error } = await supabase.from('perfil').select('id').limit(1);
        
        if (error) throw error;
        
        updateModalState('success', 'Sistema en línea', 'Conexión establecida correctamente');
        hideLoadingModal(2000);

    } catch (err) {
        console.error("❌ Error de conexión:", err.message);
        updateModalState('error', 'Error de conexión', 'No se pudo conectar con el servidor');
        hideLoadingModal(3000);
    }
}

checkConnection();

// ===============================
// AUTO-REDIRECCIÓN SI YA HAY SESIÓN
// ===============================
window.addEventListener('DOMContentLoaded', async () => {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) return;

  const userId = session.user.id;

  const { data: perfil } = await supabase
    .from('perfil')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (perfil) {
    console.log("Perfil encontrado. Redirigiendo...");
    window.location.replace('perfil.html');
  } else {
    console.log("Perfil no encontrado. Redirigiendo a inicio...");
    window.location.replace('inicio.html');
  }
});

// ===============================
// LOGIN
// ===============================
if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const emailInput = form.querySelector('input[name="email"]') || form.querySelector('input[type="email"]');
      const passInput = form.querySelector('input[name="password"]') || form.querySelector('input[type="password"]');

      const email = emailInput ? emailInput.value.trim() : '';
      const password = passInput ? passInput.value.trim() : '';

      if (!email || !password) {
        showLoadingModal('error', 'Campos incompletos', 'Por favor completa todos los campos');
        hideLoadingModal(2500);
        return;
      }

      // Mostrar modal de cargando
      showLoadingModal('loading', 'Verificando credenciales...', 'Por favor espera un momento');

      // 🔐 AUTH LOGIN
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        // Mensajes de error con modal
        if(error.message.includes("Invalid login")) {
          updateModalState('error', 'Credenciales incorrectas', 'Verifica tu correo y contraseña');
        } else if(error.message.includes("Email not confirmed")) {
          updateModalState('error', 'Email no confirmado', 'Por favor verifica tu correo electrónico');
        } else {
          updateModalState('error', 'Error de autenticación', error.message);
        }
        hideLoadingModal(3000);
        return;
      }

      const user = data.user;
      
      // Mostrar éxito
      updateModalState('success', '¡Login exitoso!', 'Bienvenido a Bondly...');

      // ===============================
      // VERIFICAR PERFIL TRAS LOGIN
      // ===============================
      const { data: perfil } = await supabase
        .from('perfil')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      setTimeout(() => {
        if (perfil) {
          window.location.href = 'perfil.html';
        } else {
          window.location.href = 'inicio.html';
        }
      }, 1500);
    });
}

// ===============================
// MODAL POLÍTICAS (SI EXISTE)
// ===============================
const modalPolicies = document.getElementById('modal-policies');
const btnPolicies = document.getElementById('btn-policies');
const spanClosePolicies = document.querySelector('.close-policies');
const btnAcceptPolicies = document.getElementById('btn-accept-policies');

if (modalPolicies) {
    if(btnPolicies) btnPolicies.addEventListener('click', (e) => {
      e.preventDefault();
      modalPolicies.style.display = 'flex';
    });

    if(spanClosePolicies) spanClosePolicies.addEventListener('click', () => {
      modalPolicies.style.display = 'none';
    });

    if(btnAcceptPolicies) btnAcceptPolicies.addEventListener('click', () => {
      modalPolicies.style.display = 'none';
    });

    window.addEventListener('click', (e) => {
      if (e.target === modalPolicies) {
        modalPolicies.style.display = 'none';
      }
    });
}