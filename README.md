# Lettera

Editor di testo per macOS (Apple Silicon), Windows e Linux (64 bit).

Il codice sorgente dell'applicazione è privato, ma le release pubbliche e lo script di installazione sono ospitati nel repository pubblico [lettera-releases](https://github.com/ManoloZocco/lettera-releases).

## Installazione (macOS Arm64)

Puoi installare rapidamente l'applicazione eseguendo il seguente comando nel Terminale. Lo script si occuperà di scaricare il file DMG dall'ultima release pubblica, installarlo in `/Applications` e rimuovere l'attributo di quarantena di macOS per consentire l'esecuzione immediata dell'applicazione.

```bash
curl -fsSL https://github.com/ManoloZocco/lettera-releases/releases/latest/download/install-macos-aarch64.sh | bash
```

### Opzioni Avanzate

Se desideri installare una versione specifica (es. una pre-release come `v0.1.1-test5`), puoi scaricare ed eseguire lo script passando il tag come argomento:

```bash
# Scarica lo script di installazione
curl -fsSL -o install.sh https://github.com/ManoloZocco/lettera-releases/releases/latest/download/install-macos-aarch64.sh

# Esegui per installare una versione specifica
bash install.sh --tag v0.1.1-test5

# Pulisci il file temporaneo
rm install.sh
```

---

*Nota: Lo script richiede i privilegi di amministratore (`sudo`) per copiare l'app nella cartella `/Applications` e rimuovere i flag di quarantena di Gatekeeper.*

## Installazione (Windows)

Scarica il file `.exe` dalla [pagina delle release](https://github.com/ManoloZocco/lettera-releases/releases/latest) ed eseguilo.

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

I pacchetti sono compilati su Ubuntu 24.04: richiedono quindi Ubuntu 24.04, Debian 13 o una distribuzione di pari età. L'aggiornamento automatico su Linux funziona solo con l'AppImage; con `.deb` e `.rpm` va scaricata a mano la versione nuova.
