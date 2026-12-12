# Wedding Paparazzi — Sara & Claudio (19 dicembre 2026)

È lo stesso sito di Giulia & Alessandro, con i nomi cambiati e un database Supabase nuovo.

## 1. Supabase (database e foto)
1. Vai su https://supabase.com e crea un **nuovo progetto** (regione consigliata: Frankfurt / EU).
2. Apri **SQL Editor → New query**, incolla tutto il file `supabase/schema.sql` e premi **Run**.
   Lo script crea tabelle, permessi, il bucket `wedding-photos`, la classifica in tempo reale e le 18 sfide iniziali (15 classiche + 3 natalizie).
3. Vai in **Project Settings → API** (o sul pulsante **Connect**) e copia:
   - **Project URL**
   - **anon / publishable key**
4. Incollali in `config.js` al posto di `INCOLLA-QUI-...`.

## 2. GitHub (pubblicazione)
1. Crea una **nuova repo** (per esempio `MatrimonioSara-Claudio`).
2. **Add file → Upload files**: trascina dentro tutti i file e le cartelle di questo zip, poi **Commit**.
3. **Settings → Pages → Build and deployment**: Source "Deploy from a branch", branch `main`, cartella `/ (root)` → **Save**.
4. Dopo un minuto il sito è su `https://TUO-UTENTE.github.io/NOME-REPO/`.

## 3. Prima del matrimonio
- **Invitati**: non serve preparare nessuna lista. La prima volta che un ospite carica una foto scrive **nome e cognome**: viene aggiunto alla lista e il telefono se lo ricorda per le foto successive. Se usa un altro telefono ritrova il suo nome nel menu (maiuscole e minuscole non contano, quindi "MARIO ROSSI" diventa "Mario Rossi" e non crea un doppione).
  Da admin → **⚙️ Sfide** → **Partecipanti** puoi comunque aggiungere o cancellare nomi (per esempio quelli scritti male).
- **Foto**: prima del caricamento ogni foto viene ridotta (lato lungo 2048 px, circa 0,3-0,5 MB invece di 3-5 MB). Così nel GB del piano Free di Supabase ci stanno oltre 2000 foto.
- **Password admin**: `saraeclaudio`. Si cambia in `js/admin.js`, riga 5.
- **Sfide**: si modificano, aggiungono o nascondono da admin → **⚙️ Sfide**.
- **Foto di sfondo**: `img/sfondo.jpg` (Sara e Claudio in spiaggia). Per cambiarla basta sostituire il file tenendo lo stesso nome.
- **Prova generale**: carica una foto di prova dal telefono, controlla classifica e galleria, poi in admin usa **🗑 Svuota tutti i dati di test** e cancella dalla lista Partecipanti i nomi usati per la prova (lo svuota non li tocca).
