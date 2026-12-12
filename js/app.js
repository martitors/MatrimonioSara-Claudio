// ============================================================
//  app.js — Pagina principale: sfide + upload foto
// ============================================================

// --- Inizializzazione Supabase ---
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- Stato ---
let sfide = [];
let partecipanti = [];
let fotoFile = null;

// --- DOM ---
const sfideGrid    = document.getElementById('sfide-grid');
const sfidaSelect  = document.getElementById('sfida-select');
const fotoInput    = document.getElementById('foto-input');
const previewImg   = document.getElementById('preview-img');
const uploadPreview = document.getElementById('upload-preview');
const uploadForm   = document.getElementById('upload-form');
const submitBtn    = document.getElementById('submit-btn');
const toast        = document.getElementById('toast');

// ============================================================
//  Caricamento sfide da Supabase (tabella "sfide")
// ============================================================
async function caricaSfide() {
  const { data, error } = await supabaseClient
    .from('sfide')
    .select('*')
    .order('ordine', { ascending: true });

  if (error || !data || data.length === 0) {
    sfideGrid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div>Impossibile caricare le sfide.</div>`;
    console.error(error);
    return;
  }

  sfide = [...data].sort((a, b) => a.punti - b.punti || a.id - b.id);
  renderSfide();
  popolaSelect();
}

function getSfidaClasse(punti) {
  if (punti <= 3) return 'sfida-card-low';
  if (punti <= 5) return 'sfida-card-mid';
  if (punti <= 7) return 'sfida-card-high';
  if (punti <= 9) return 'sfida-card-very-high';
  return 'sfida-card-top';
}

function normalizeSfidaTag(tag) {
  return String(tag || '').trim().toLowerCase();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttr(value) {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

function normalizeNomePartecipante(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function isMissingPartecipantiTable(error) {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return msg.includes('relation') && msg.includes('partecipanti') && msg.includes('does not exist');
}

function normalizeVisibleTag(tag) {
  const value = String(tag || '').trim().toLowerCase();
  if (value === 'mattina' || value === 'pomeriggio' || value === 'general') return value;
  return 'general';
}

function getVisibleTagLabel(tag) {
  if (tag === 'mattina') return '☀️ Mattina';
  if (tag === 'pomeriggio') return '🌙 Pomeriggio';
  return '';
}

function getSfidaVisibleTag(sfida) {
  return normalizeVisibleTag(sfida.tag_visibile);
}

function renderSfide() {
  const sfideVisibili = sfide.filter(s => normalizeSfidaTag(s.tag) !== 'hide');
  sfideGrid.innerHTML = sfideVisibili.map(s => `
    <div class="sfida-card ${getSfidaClasse(s.punti)}">
      <span class="sfida-desc">${s.descrizione}</span>
      <span class="sfida-meta">
        ${getVisibleTagLabel(getSfidaVisibleTag(s)) ? `<span class="sfida-time-inline">${getVisibleTagLabel(getSfidaVisibleTag(s))}</span>` : ''}
        <span class="sfida-punti">+${s.punti} pt</span>
      </span>
    </div>
  `).join('');

  if (sfideVisibili.length === 0) {
    sfideGrid.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div>Al momento non ci sono sfide visibili.</div>`;
  }
}

function popolaSelect() {
  const sfideVisibili = sfide.filter(s => normalizeSfidaTag(s.tag) !== 'hide');
  const opzioni = sfideVisibili.map(s =>
    `<option value="${s.id}">${s.descrizione} (+${s.punti} pt)</option>`
  ).join('');
  sfidaSelect.innerHTML = '<option value="">— Scegli una sfida —</option>' + opzioni;
}

// ============================================================
//  Anteprima foto
// ============================================================
fotoInput.addEventListener('change', () => {
  const file = fotoInput.files[0];
  if (!file) return;
  fotoFile = file;
  previewImg.src = URL.createObjectURL(file);
  uploadPreview.style.display = 'block';
});

// ============================================================
//  Riduzione foto prima del caricamento
//  Piano Free di Supabase = 1 GB: una foto da telefono pesa 3-5 MB,
//  ridotta a 2048 px pesa circa 0,5 MB e sullo schermo è identica.
//  Se il browser non riesce a leggerla (es. HEIC), carica l'originale.
// ============================================================
const FOTO_LATO_MAX = 2048;
const FOTO_QUALITA  = 0.85;

function leggiImmagine(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload  = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = e  => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

async function comprimiFoto(file) {
  try {
    if (!file || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type || '')) return file;
    const img = await leggiImmagine(file);  // il browser applica già la rotazione EXIF
    const larghezza = img.naturalWidth  || img.width;
    const altezza   = img.naturalHeight || img.height;
    if (!larghezza || !altezza) return file;

    const scala = Math.min(1, FOTO_LATO_MAX / Math.max(larghezza, altezza));
    const w = Math.round(larghezza * scala);
    const h = Math.round(altezza * scala);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';          // sfondo bianco per eventuali PNG trasparenti
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);

    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', FOTO_QUALITA));
    if (!blob || blob.size >= file.size) return file;  // già piccola: tiene l'originale

    const base = (file.name || 'foto').replace(/\.[^.]+$/, '') || 'foto';
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch (e) {
    console.warn('Riduzione foto non riuscita, carico l\'originale', e);
    return file;
  }
}

// ============================================================
//  Submit form
// ============================================================
uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const nomeInput  = document.getElementById('nomi-input');
  const sceltoNome = (nomeInput.dataset.selected || '').trim();
  const scrittoNome = formattaNomeCognome(nomeInput.value);
  const playerName = sceltoNome || trovaPartecipante(scrittoNome) || (isNomeCognomeValido(scrittoNome) ? scrittoNome : '');
  const sfidaId    = parseInt(sfidaSelect.value, 10);
  const caption    = document.getElementById('caption').value.trim();

  // Validazione base
  if (!playerName) {
    nomeInput.classList.add('nome-input-invalid');
    return mostraToast('Scrivi nome e cognome', 'error');
  }
  if (!sfidaId)    return mostraToast('Scegli una sfida', 'error');
  if (!fotoFile)   return mostraToast('Aggiungi una foto', 'error');

  const sfida = sfide.find(s => s.id === sfidaId);
  if (!sfida) return mostraToast('Sfida non valida', 'error');

  // UI: loading
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="spinner"></span>Caricamento…';

  try {
    // 0. Registrazione: se il nome non è ancora in lista, lo aggiunge
    if (!trovaPartecipante(playerName)) {
      await registraPartecipante(playerName);
    }
    ricordaNome(playerName);

    // Assegna i punti una sola volta per categoria e partecipante.
    const { data: existingSubmission, error: checkError } = await supabaseClient
      .from('submissions')
      .select('id')
      .eq('player_name', playerName)
      .eq('category', sfida.descrizione)
      .limit(1);

    if (checkError) throw checkError;
    const pointsToAssign = existingSubmission && existingSubmission.length > 0 ? 0 : sfida.punti;

    // 1. Riduce la foto (lato lungo max 2048 px) e la carica su Supabase Storage
    const fotoDaCaricare = await comprimiFoto(fotoFile);
    const ext      = fotoDaCaricare.name.split('.').pop().toLowerCase();
    const safeName = playerName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const filePath = `${safeName}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabaseClient
      .storage
      .from('wedding-photos')
      .upload(filePath, fotoDaCaricare, { upsert: false });

    if (uploadError) throw uploadError;

    // 2. Recupera URL pubblico
    const { data: urlData } = supabaseClient
      .storage
      .from('wedding-photos')
      .getPublicUrl(filePath);

    const photoUrl = urlData.publicUrl;

    // 3. Salva record nella tabella submissions
    const { error: dbError } = await supabaseClient
      .from('submissions')
      .insert({
        player_name: playerName,
        category:    sfida.descrizione,
        points:      pointsToAssign,
        photo_url:   photoUrl,
        caption:     caption || null,
      });

    if (dbError) throw dbError;

    // Successo
    if (pointsToAssign > 0) {
      mostraToast(`+${pointsToAssign} punti! Foto caricata 🎉`, 'success');
    } else {
      mostraToast('Foto caricata! Punti gia assegnati per questa categoria.', 'success');
    }
    resetForm();

  } catch (err) {
    console.error(err);
    mostraToast('Errore durante il caricamento. Riprova.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Carica la foto';
  }
});

// ============================================================
//  Utilities
// ============================================================
function resetForm() {
  uploadForm.reset();
  fotoFile = null;
  uploadPreview.style.display = 'none';
  previewImg.src = '';
  sfidaSelect.value = '';
  // Il nome resta: chi è registrato non deve riscriverlo a ogni foto
  impostaNomeInput(leggiNomeRicordato());
  const dropdown = document.getElementById('nome-dropdown');
  if (dropdown) dropdown.classList.remove('open');
}

let toastTimer;
function mostraToast(msg, tipo = '') {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className = `toast ${tipo} show`;
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

// ============================================================
//  Partecipanti: registrazione con nome e cognome
//  - chi è già in lista lo sceglie dal menu
//  - chi è nuovo scrive nome e cognome e viene aggiunto alla lista
//  - il telefono si ricorda il nome per le foto successive
// ============================================================
const NOME_STORAGE_KEY = 'wp_sara_claudio_nome';
let partecipantiCaricati = false;

function formattaNomeCognome(value) {
  return normalizeNomePartecipante(value)
    .toLowerCase()
    .replace(/(^|[\s'’\-])(\p{L})/gu, (m, sep, lettera) => sep + lettera.toUpperCase());
}

function isNomeCognomeValido(nome) {
  const parole = nome.split(' ').filter(p => /\p{L}/u.test(p));
  return parole.length >= 2 && nome.length <= 60;
}

function trovaPartecipante(nome) {
  const cercato = String(nome || '').toLowerCase();
  return partecipanti.find(n => n.toLowerCase() === cercato) || null;
}

function aggiungiPartecipanteLocale(nome) {
  if (trovaPartecipante(nome)) return;
  partecipanti.push(nome);
  partecipanti.sort((a, b) => a.localeCompare(b, 'it'));
}

function leggiNomeRicordato() {
  try { return normalizeNomePartecipante(localStorage.getItem(NOME_STORAGE_KEY) || ''); }
  catch { return ''; }
}

function ricordaNome(nome) {
  try { localStorage.setItem(NOME_STORAGE_KEY, nome); } catch { /* storage non disponibile */ }
}

async function registraPartecipante(nome) {
  const { error } = await supabaseClient
    .from('partecipanti')
    .insert({ nome });
  // 23505 = nome già presente (registrato da un altro telefono): va bene così
  if (error && error.code !== '23505') throw error;
  aggiungiPartecipanteLocale(nome);
}

function impostaNomeInput(nome) {
  const input = document.getElementById('nomi-input');
  if (!input) return;
  input.value = nome || '';
  if (nome) input.dataset.selected = nome;
  else delete input.dataset.selected;
  input.classList.remove('nome-input-invalid');
  aggiornaHintNome();
}

function aggiornaHintNome() {
  const input = document.getElementById('nomi-input');
  const hint  = document.getElementById('nome-hint');
  if (!input || !hint) return;
  const scelto = input.dataset.selected || '';
  if (scelto && partecipantiCaricati && !trovaPartecipante(scelto)) {
    hint.innerHTML = `✨ Nuovo partecipante: <strong>${escapeHtml(scelto)}</strong> verrà aggiunto alla lista.`;
  } else if (scelto) {
    hint.textContent = `Ciao ${scelto.split(' ')[0]}! Non sei tu? Cancella e scrivi il tuo nome.`;
  } else {
    hint.textContent = 'La prima volta scrivi nome e cognome per registrarti. Poi il telefono si ricorda di te.';
  }
}

// --- Avvio ---
caricaSfide();
impostaNomeInput(leggiNomeRicordato());
caricaPartecipanti();

async function caricaPartecipanti() {
  try {
    const { data, error } = await supabaseClient
      .from('partecipanti')
      .select('nome')
      .order('nome', { ascending: true });

    if (!error && Array.isArray(data)) {
      partecipanti = data
        .map(row => normalizeNomePartecipante(row.nome))
        .filter(Boolean);
    } else {
      console.warn('Errore tabella partecipanti:', error);
    }
  } catch (e) {
    console.warn('Impossibile caricare i partecipanti', e);
  }
  partecipantiCaricati = true;
  inizializzaAutocomplete();
  aggiornaHintNome();
}

function inizializzaAutocomplete() {
  const input    = document.getElementById('nomi-input');
  const dropdown = document.getElementById('nome-dropdown');
  if (!input || !dropdown || input.dataset.autocomplete === '1') return;
  input.dataset.autocomplete = '1';

  function mostraOpzioni(filtro) {
    const lista = filtro
      ? partecipanti.filter(n => n.toLowerCase().includes(filtro.toLowerCase()))
      : partecipanti;

    const nuovo = formattaNomeCognome(filtro);
    const puoRegistrarsi = filtro && isNomeCognomeValido(nuovo) && !trovaPartecipante(nuovo);

    let html = lista
      .map(n => `<div class="nome-option" data-nome="${escapeHtmlAttr(n)}">${evidenzia(n, filtro)}</div>`)
      .join('');
    if (puoRegistrarsi) {
      html += `<div class="nome-option nome-option-nuovo" data-nome="${escapeHtmlAttr(nuovo)}">➕ Sono nuovo: registrami come <strong>${escapeHtml(nuovo)}</strong></div>`;
    }

    if (!html) { dropdown.classList.remove('open'); return; }
    dropdown.innerHTML = html;
    dropdown.classList.add('open');
  }

  function evidenzia(nome, q) {
    if (!q) return escapeHtml(nome);
    const i = nome.toLowerCase().indexOf(q.toLowerCase());
    if (i === -1) return escapeHtml(nome);
    return escapeHtml(nome.slice(0, i)) + '<strong>' + escapeHtml(nome.slice(i, i + q.length)) + '</strong>' + escapeHtml(nome.slice(i + q.length));
  }

  function seleziona(nome) {
    impostaNomeInput(nome);
    dropdown.classList.remove('open');
  }

  input.addEventListener('focus', () => mostraOpzioni(input.value));
  input.addEventListener('input', () => {
    delete input.dataset.selected;
    input.classList.remove('nome-input-invalid');
    mostraOpzioni(input.value);
  });

  // Evita che il blur chiuda il dropdown prima che il click registri
  dropdown.addEventListener('mousedown', e => e.preventDefault());
  dropdown.addEventListener('click', e => {
    const opt = e.target.closest('.nome-option');
    if (opt) seleziona(opt.dataset.nome);
  });
  dropdown.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  dropdown.addEventListener('touchend', e => {
    const opt = e.target.closest('.nome-option');
    if (opt) { e.preventDefault(); seleziona(opt.dataset.nome); }
  });

  input.addEventListener('blur', () => {
    setTimeout(() => dropdown.classList.remove('open'), 150);
    if (input.dataset.selected) return;
    // Nome già in lista (maiuscole/minuscole ignorate) → lo usa
    const match = trovaPartecipante(formattaNomeCognome(input.value));
    if (match) { seleziona(match); return; }
    // Nome nuovo con nome e cognome → registrazione
    const nuovo = formattaNomeCognome(input.value);
    if (isNomeCognomeValido(nuovo)) { seleziona(nuovo); return; }
    if (input.value.trim()) input.classList.add('nome-input-invalid');
    aggiornaHintNome();
  });
}
