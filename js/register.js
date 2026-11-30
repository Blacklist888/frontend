import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ'; 
const supabase = createClient(supabaseUrl, supabaseKey);

const regForm = document.getElementById('register-form');
const message = document.getElementById('message');

// ===============================
// VALIDACIÓN DE DATOS
// ===============================
function validateData(nombre, apellido, email, password, password2) {
  if (!nombre || !apellido || !email || !password || !password2) {
    showMessage('Completa todos los campos', 'red');
    return false;
  }

  // Validación de correo UCV (opcional, si quieres forzarlo)
  if (!email.endsWith('@ucvvirtual.edu.pe')) {
    showMessage('Usa tu correo institucional UCV', 'red');
    return false; 
    // (Descomenta las líneas de arriba si quieres activar esta regla)
  }

  if (password.length < 6) {
    showMessage('La contraseña debe tener al menos 6 caracteres', 'red');
    return false;
  }

  if (password !== password2) {
    showMessage('Las contraseñas no coinciden', 'red');
    return false;
  }

  return true;
}

// ===============================
// MENSAJES EN PANTALLA
// ===============================
function showMessage(text, color = 'red') {
  message.style.color = color;
  message.textContent = text;
}

regForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const nombre = regForm['name'].value.trim();
  const apellido = regForm['surname'].value.trim();
  const email = regForm['reg-email'].value.trim();
  const password = regForm['reg-password'].value.trim();
  const password2 = regForm['reg-password2'].value.trim();

  if (!validateData(nombre, apellido, email, password, password2)) return;

  showMessage('Registrando...', 'white');

  // 1️⃣ Crear usuario en AUTH
  // Agregamos 'options' para decirle a dónde volver después del correo
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // ⚠️ IMPORTANTE: Redirigir al login para que inicie sesión tras confirmar
      emailRedirectTo: 'http://127.0.0.1:5500/login.html',
      // Guardamos el nombre y apellido en la metadata del usuario para usarlos luego
      data: {
        first_name: nombre,
        last_name: apellido
      }
    }
  });

  if (error) {
    showMessage(error.message, 'red');
    return;
  }

  // NOTA: No insertamos nada en la base de datos todavía.
  // Dejamos que 'inicio.js' cree el perfil cuando el usuario entre por primera vez.
  
  showMessage(
    'Cuenta creada ✅ Revisa tu correo para verificarla 📩',
    '#8fbc8f'
  );

  regForm.reset();
});