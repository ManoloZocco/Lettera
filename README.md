# Lettera

Editor di testo per chi ama scrivere, per macOS (chip Apple e Intel), Windows e Linux (64 bit).

Lettera è software libero, con licenza [GNU GPL 3.0 o successiva](#licenza). Qui ci sono il codice e, nelle [release](https://github.com/ManoloZocco/Lettera/releases), gli installer. La [pagina di download](https://manolozocco.github.io/lettera-releases/) sceglie il file giusto e spiega il primo avvio su ogni sistema.

## Installazione (macOS)

Serve macOS 13.3 Ventura o successivo. Ci sono due `.dmg`: quello che finisce in `_aarch64.dmg` per i Mac con chip Apple e quello che finisce in `_x64.dmg` per i Mac con processore Intel. Se scarichi il `.dmg` dal browser, la prima volta macOS blocca l'app: da macOS 15 si sblocca una volta sola da *Impostazioni di Sistema › Privacy e sicurezza › Apri comunque*. Lo script qui sotto evita questo passaggio.

Puoi installare rapidamente l'applicazione eseguendo il seguente comando nel Terminale. Lo script scarica dall'ultima release pubblica il DMG adatto al tuo Mac, copia l'app in `/Applications`, le toglie l'attributo di quarantena di macOS e la apre. Funziona su un Mac così com'è: non serve installare altro (né gli strumenti per sviluppatori né Python) e non tocca Gatekeeper, SIP o altre impostazioni di sicurezza.

```bash
curl -fsSL https://github.com/ManoloZocco/Lettera/releases/latest/download/install-macos-aarch64.sh | bash
```

### Opzioni Avanzate

Se desideri installare una versione specifica (es. una pre-release come `v0.1.1-test5`), puoi scaricare ed eseguire lo script passando il tag come argomento:

```bash
# Scarica lo script di installazione
curl -fsSL -o install.sh https://github.com/ManoloZocco/Lettera/releases/latest/download/install-macos-aarch64.sh

# Esegui per installare una versione specifica
bash install.sh --tag v0.1.1-test5

# Pulisci il file temporaneo
rm install.sh
```

---

*Nota: con un account amministratore, il tipo predefinito su un Mac personale, lo script non chiede la password. La chiede solo per sostituire una copia di Lettera installata come amministratore dalle versioni precedenti dello script. Con un account standard l'app viene installata nella cartella Applicazioni dell'utente (`~/Applications`).*

## Installazione (Windows)

Scarica il file `.exe` dalla [pagina delle release](https://github.com/ManoloZocco/Lettera/releases/latest) ed eseguilo.

L'installer non è firmato con un certificato commerciale, quindi al primo avvio Windows SmartScreen mostra un avviso: scegli *Ulteriori informazioni* e poi *Esegui comunque*. Gli aggiornamenti successivi vengono installati dall'applicazione stessa, senza ripetere questo passaggio.

## Installazione (Linux 64 bit)

Dalla stessa pagina delle release scegli il formato che preferisci:

```bash
# Debian, Ubuntu e derivate
sudo dpkg -i Lettera_*_amd64.deb

# Fedora, openSUSE e derivate
sudo rpm -i Lettera-*.x86_64.rpm

# Qualsiasi distribuzione, senza installare nulla
chmod +x Lettera_*_amd64.AppImage
./Lettera_*_amd64.AppImage
```

I pacchetti sono compilati su Ubuntu 24.04: richiedono quindi Ubuntu 24.04, Debian 13 o una distribuzione di pari età. Lettera si aggiorna da sola in tutti e tre i formati; con `.deb` e `.rpm` chiede la password per installare la versione nuova.

## Compilare dal codice

Servono [Bun](https://bun.sh), [Rust](https://rustup.rs) stabile e le dipendenze di sistema di Tauri 2 ([elenco per sistema](https://v2.tauri.app/start/prerequisites/)). Su Ubuntu e Debian (la stessa lista che usa il workflow di rilascio):

```bash
sudo apt-get install libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev \
  librsvg2-dev libxdo-dev libssl-dev patchelf file build-essential
```

Poi:

```bash
git clone https://github.com/ManoloZocco/Lettera.git
cd Lettera
bun install
bun tauri dev        # avvia l'app in modalità sviluppo
bun run test         # test del frontend
cargo test --manifest-path src-tauri/Cargo.toml   # test del backend Rust
```

Per creare gli installer senza la chiave con cui sono firmati gli aggiornamenti ufficiali:

```bash
bun tauri build --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

I file finiscono in `src-tauri/target/release/bundle/`. Una copia compilata così cerca comunque gli aggiornamenti ufficiali e, alla prima versione nuova, li installa al posto della tua. Le release ufficiali le costruisce GitHub Actions a ogni push su `main` (vedi [docs/RELEASING.md](docs/RELEASING.md)).

## Segnalare un problema

Apri una [issue](https://github.com/ManoloZocco/Lettera/issues) indicando la versione (Impostazioni › Informazioni), il sistema operativo e i passi per riprodurre il problema.

## Licenza

Copyright © 2026 Manolo Zocco.

Lettera è software libero: puoi ridistribuirlo e modificarlo secondo i termini della GNU General Public License pubblicata dalla Free Software Foundation, versione 3 o (a tua scelta) qualsiasi versione successiva. È distribuito senza alcuna garanzia. Il testo completo è nel file [LICENSE](LICENSE).

I dati e le risorse di terze parti che l'app include o scarica restano sotto le loro licenze:

- thesaurus: [src-tauri/resources/thesaurus/NOTICE.md](src-tauri/resources/thesaurus/NOTICE.md);
- suoni di digitazione (Mechvibes, MIT): `public/sounds/*/CREDITS.md`;
- suoni d'ambiente (Freesound, CC0): [scripts/ambient/CREDITS.md](scripts/ambient/CREDITS.md);
- caratteri Inter, JetBrains Mono e Literata (SIL Open Font License 1.1) e Special Elite (Apache 2.0): i testi sono accanto ai file in `public/fonts/`.
