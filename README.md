# Lettera

Editor di testo per macOS (Apple Silicon).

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
