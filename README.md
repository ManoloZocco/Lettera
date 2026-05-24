# Lettera

Editor di testo per macOS (Apple Silicon).

## Installazione (macOS Arm64)

Puoi installare rapidamente l'applicazione utilizzando lo script di installazione automatica. Lo script si occupa di scaricare il file DMG dall'ultima release di GitHub, installare l'app in `/Applications` e rimuovere l'attributo di quarantena di macOS per consentire l'esecuzione immediata dell'applicazione.

Scegli una delle seguenti modalità di installazione:

### Opzione 1: Installazione rapida tramite GitHub CLI (`gh`)
Se hai installato la CLI di GitHub (`gh`) e sei autenticato (raccomandato per repository privati), puoi eseguire l'installatore con un singolo comando:

```bash
gh release download --repo ManoloZocco/Lettera -p install-macos-aarch64.sh -O - | bash
```

### Opzione 2: Esecuzione locale (se hai clonato il repository)
Se hai già clonato il repository in locale, puoi eseguire direttamente lo script presente nella cartella `scripts`:

```bash
chmod +x scripts/install-macos-aarch64.sh
./scripts/install-macos-aarch64.sh
```

### Opzione 3: Tramite `curl` (usando un token d'accesso)
Se vuoi scaricare ed eseguire lo script via `curl` su un sistema in cui non è configurata la CLI di GitHub, assicurati di esportare la variabile `GITHUB_TOKEN` prima di eseguire il comando:

```bash
export GITHUB_TOKEN="il_tuo_token_personale"
curl -fsSL -H "Authorization: token $GITHUB_TOKEN" \
  https://raw.githubusercontent.com/ManoloZocco/Lettera/main/scripts/install-macos-aarch64.sh | bash
```

---

*Nota: Lo script richiede privilegi di amministratore (`sudo`) durante l'installazione per poter copiare l'app nella cartella `/Applications` e rimuovere i flag di quarantena di Gatekeeper.*
