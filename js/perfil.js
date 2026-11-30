import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.0/+esm";

// ⚠️ TUS CREDENCIALES
const supabaseUrl = 'https://wndcobimcqgocedmbsvu.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ'; 

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true }
});

let userId = null;
let fotos = [];
let fotoIndex = 0;

// Referencias Globales del Modal
const modal = document.getElementById('perfilModal');
const imgModal = document.getElementById('modalFotoPerfil');

// ==========================================
// 🛡️ 1. VALIDAR SESIÓN
// ==========================================
async function validarSesion() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.replace('login.html');
    return;
  }
  userId = session.user.id;
  //console.log("Usuario:", userId);
  cargarPerfilPrincipal();
}

window.addEventListener('DOMContentLoaded', validarSesion);

// ==========================================
// 👤 2. CARGAR PERFIL PRINCIPAL
// ==========================================
async function cargarPerfilPrincipal() {
  const { data, error } = await supabase
    .from('perfil')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) return console.error(error);

  setText('nombre', data.nombre);
  setText('edad', data.edad);
  setText('genero', data.genero);
  setText('carrera', data.carrera);
  setText('sede', data.sede);
  setText('descripcion', data.descripcion);
  setText('interes', data.interes || data.interes_social);

  if (data.foto) {
    const circulo = document.getElementById('foto-perfil');
    if (circulo) {
      circulo.style.backgroundImage = `url('${data.foto}?t=${Date.now()}')`;
      circulo.style.backgroundSize = 'cover';
      circulo.style.backgroundPosition = 'center';
    }
  }
}

function setText(id, valor) {
  const el = document.getElementById(id);
  if (el) el.textContent = valor || '';
}

// ==========================================
// 📸 3. SUBIR FOTO PERFIL (Círculo Morado)
// ==========================================
const inputPrincipal = document.getElementById('foto-input');
const circuloPerfil = document.getElementById('foto-perfil');

if (inputPrincipal) {
  inputPrincipal.addEventListener('change', async (e) => {
    if (e.target.files.length === 0) return;
    const file = e.target.files[0];
    const ext = file.name.split('.').pop();
    const filePath = `${userId}/perfil.${ext}`;

    if(circuloPerfil) circuloPerfil.style.opacity = '0.5';

    try {
      // Bucket: foto-perfil
      const { error: upErr } = await supabase.storage.from('foto-perfil').upload(filePath, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: { publicUrl } } = supabase.storage.from('foto-perfil').getPublicUrl(filePath);

      const { error: dbErr } = await supabase.from('perfil').update({ foto: publicUrl }).eq('id', userId);
      if (dbErr) throw dbErr;

      alert("¡Foto de perfil actualizada!");
      if(circuloPerfil) circuloPerfil.style.backgroundImage = `url('${publicUrl}?t=${Date.now()}')`;

    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      if(circuloPerfil) circuloPerfil.style.opacity = '1';
    }
  });
}

// ==========================================
// 🖼️ 4. MODAL DE GALERÍA (Ver Perfil)
// ==========================================
const btnVerPerfil = document.getElementById('verPerfilBtn');

if (btnVerPerfil && modal) {
  btnVerPerfil.addEventListener('click', async () => {
    // 1. Datos perfil
    const { data: perfil } = await supabase.from('perfil').select('*').eq('id', userId).single();
    
    // 2. Fotos galería
    const { data: extras } = await supabase.from('fotos_usuario').select('url').eq('usuario_id', userId);

    // 3. Combinar
    fotos = [];
    if (perfil?.foto) fotos.push(perfil.foto);
    if (extras) fotos.push(...extras.map(f => f.url));
    if (fotos.length === 0) fotos.push('images/logos.png');

    fotoIndex = 0;

    // Llenar datos
    setText('modalNombre', perfil.nombre);
    setText('modalEdad', perfil.edad);
    setText('modalGenero', perfil.genero);
    setText('modalCarrera', perfil.carrera);
    setText('modalSede', perfil.sede);
    setText('modalDescripcion', perfil.descripcion);
    setText('modalInteres', perfil.interes || perfil.interes_social);

    // Mostrar modal y fotos
    actualizarModalImagen();
    generarIndicadores();
    modal.classList.add('show');
    modal.style.display = 'block';
  });

  // Cerrar Modal
  const close = document.getElementById('cerrarModal');
  if(close) close.onclick = () => { modal.classList.remove('show'); modal.style.display = 'none'; };
  window.onclick = (e) => { if(e.target === modal) { modal.classList.remove('show'); modal.style.display = 'none'; }};
  
  // Botones Next/Prev
  const prev = document.getElementById('btnPrevFoto');
  const next = document.getElementById('btnNextFoto');
  if(prev) prev.onclick = () => { fotoIndex = (fotoIndex - 1 + fotos.length) % fotos.length; actualizarModalImagen(); };
  if(next) next.onclick = () => { fotoIndex = (fotoIndex + 1) % fotos.length; actualizarModalImagen(); };
}

// ==========================================
// ➕ 5. SUBIR FOTO A GALERÍA (Bucket: fotos2)
// ==========================================
const btnSubirExtra = document.getElementById('btnSubirFoto');
const inputExtra = document.getElementById('inputFotoExtra');

if (btnSubirExtra && inputExtra) {
    btnSubirExtra.onclick = () => inputExtra.click();

    inputExtra.onchange = async (e) => {
        if (e.target.files.length === 0) return;
        const file = e.target.files[0];

        btnSubirExtra.textContent = "Subiendo...";
        btnSubirExtra.disabled = true;

        try {
            const ext = file.name.split('.').pop();
            const filePath = `${userId}/${Date.now()}.${ext}`;

            // Bucket: fotos2
            const { error: upErr } = await supabase.storage.from('fotos2').upload(filePath, file);
            if (upErr) throw upErr;

            const { data: { publicUrl } } = supabase.storage.from('fotos2').getPublicUrl(filePath);

            const { error: dbErr } = await supabase.from('fotos_usuario').insert([{ usuario_id: userId, url: publicUrl }]);
            if (dbErr) throw dbErr;

            // ACTUALIZAR MODAL AL INSTANTE
            fotos.push(publicUrl);
            fotoIndex = fotos.length - 1; // Ir a la nueva foto
            
            // ✅ AHORA SI FUNCIONA PORQUE ES GLOBAL
            actualizarModalImagen();
            generarIndicadores();

            alert("¡Foto añadida a la galería!");

        } catch (error) {
            console.error(error);
            alert("Error: " + error.message);
        } finally {
            btnSubirExtra.textContent = "📸 Añadir Foto";
            btnSubirExtra.disabled = false;
        }
    };
}

// ==========================================
// 🛠️ FUNCIONES GLOBALES (ACCESIBLES DESDE TODO EL CÓDIGO)
// ==========================================
function actualizarModalImagen() {
    if (fotos.length > 0 && imgModal) {
        imgModal.src = fotos[fotoIndex];
    }
    document.querySelectorAll('.indicator-dot').forEach((d, i) => d.classList.toggle('active', i === fotoIndex));
}

function generarIndicadores() {
    const cont = document.getElementById('photoIndicator');
    if(!cont) return;
    cont.innerHTML = '';
    fotos.forEach((_, i) => {
        const dot = document.createElement('div');
        dot.className = `indicator-dot ${i === fotoIndex ? 'active' : ''}`;
        dot.onclick = () => { fotoIndex = i; actualizarModalImagen(); };
        cont.appendChild(dot);
    });
}

// ==========================================
// 🚪 6. LOGOUT Y LINKS
// ==========================================
const btnLogout = document.getElementById('gato-logout');
if(btnLogout) btnLogout.onclick = async () => { await supabase.auth.signOut(); localStorage.clear(); window.location.replace('login.html'); };

const l1 = document.getElementById('gato-link1');
const l2 = document.getElementById('gato-link2');
if(l1) l1.onclick = () => window.open('https://trilce.ucv.edu.pe/modulos/trilce.aspx', '_blank');
if(l2) l2.onclick = () => window.open('https://ucv.blackboard.com/', '_blank');
const l3 = document.getElementById('gato-edit');
if(l3) l3.onclick = () => window.location.href = 'inicio.html';