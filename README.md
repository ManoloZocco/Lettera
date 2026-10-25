# Lettera

Editor di testo per macOS (chip Apple e Intel), Windows e Linux (64 bit).

Il codice sorgente dell'applicazione è privato, ma le release pubbliche e lo script di installazione sono ospitati nel repository pubblico [lettera-releases](https://github.com/ManoloZocco/lettera-releases). La [pagina di download](https://manolozocco.github.io/lettera-releases/) sceglie il file giusto e spiega il primo avvio su ogni sistema.

## Installazione (macOS)

Serve macOS 13.3 Ventura o successivo. Ci sono due `.dmg`: quello che finisce in `_aarch64.dmg` per i Mac con chip Apple e quello che finisce in `_x64.dmg` per i Mac con processore Intel. Se scarichi il `.dmg` dal browser, la prima volta macOS blocca l'app: da macOS 15 si sblocca una volta sola da *Impostazioni di Sistema › Privacy e sicurezza › Apri comunque*. Lo script qui sotto evita questo passaggio.

Puoi installare rapidamente l'applicazione eseguendo il seguente comando nel Terminale. Lo script scarica dall'ultima release pubblica il DMG adatto al tuo Mac, copia l'app in `/Applications`, le toglie l'attributo di quarantena di macOS e la apre. Funziona su un Mac così com'è: non serve installare altro (né gli strumenti per sviluppatori né Python) e non tocca Gatekeeper, SIP o altre impostazioni di sicurezza.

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

*Nota: con un account amministratore, il tipo predefinito su un Mac personale, lo script non chiede la password. La chiede solo per sostituire una copia di Lettera installata come amministratore dalle versioni precedenti dello script. Con un account standard l'app viene installata nella cartella Applicazioni dell'utente (`~/Applications`).*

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

I pacchetti sono compilati su Ubuntu 24.04: richiedono quindi Ubuntu 24.04, Debian 13 o una distribuzione di pari età. Lettera si aggiorna da sola in tutti e tre i formati; con `.deb` e `.rpm` chiede la password per installare la versione nuova.
