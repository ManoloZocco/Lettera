// Lettera — pagina di download.
//
// Senza JavaScript la pagina funziona lo stesso: il pulsante principale porta
// alla scelta del sistema, ogni pulsante di download apre la pagina
// dell'ultima release su GitHub (con il nome del file da prendere) e le
// istruzioni dei tre sistemi sono tutte visibili. Lo script aggiunge:
// - il sistema del visitatore, per il pulsante principale e la scheda giusta;
// - i link diretti ai file dell'ultima release, chiesti all'API di GitHub;
// - le istruzioni giuste per la versione (vedi SIGNED_SINCE);
// - il promemoria che compare quando parte il download;
// - le schede del primo avvio, con i link diretti (#primo-avvio-windows) e
//   le domande che si aprono da sole quando un link porta lì (#cestino).

(function () {
  "use strict";

  var REPO = "ManoloZocco/lettera";
  var API = "https://api.github.com/repos/" + REPO + "/releases/latest";
  // Il numero nella chiave cambia quando cambia la forma dei dati salvati.
  var CACHE_KEY = "lettera-latest-release-v3";
  var CACHE_MS = 10 * 60 * 1000;

  // Prima versione con il bundle macOS firmato per intero (firma ad hoc).
  // Quelle precedenti, scaricate dal browser, macOS le dice «danneggiate» e
  // non offre «Apri comunque»: per loro la pagina mostra la strada con il
  // Terminale. Va aggiornata se la firma esce in un'altra versione.
  var SIGNED_SINCE = "0.2.48";

  // I nomi dei file cambiano a ogni versione (Lettera_0.2.47_aarch64.dmg):
  // si riconoscono dalla fine del nome. Il .dmg per Intel c'è dalla 0.2.48,
  // e può mancare in una release in cui la sua build è fallita.
  var ASSETS = {
    mac: /_aarch64\.dmg$/,
    macintel: /_x64\.dmg$/,
    win: /_x64-setup\.exe$/,
    appimage: /_amd64\.AppImage$/,
    deb: /_amd64\.deb$/,
    rpm: /\.x86_64\.rpm$/,
  };
  var ASSET_PLATFORM = { mac: "mac", macintel: "mac", win: "win", appimage: "linux", deb: "linux", rpm: "linux" };
  var PLATFORM_LABEL = { mac: "Mac", win: "Windows", linux: "Linux" };
  // Il file del pulsante principale per ogni sistema; sui Mac Intel è macintel.
  var HERO_ASSET = { mac: "mac", win: "win", linux: "appimage" };
  // Il requisito scritto sotto il pulsante principale, per file.
  var ASSET_REQ = {
    mac: "Mac con chip Apple, macOS 13.3 o più recente",
    macintel: "Mac con processore Intel, macOS 13.3 o più recente",
    win: "Windows 10 e 11, 64 bit",
    appimage: "Ubuntu 24.04, Debian 13, Fedora 40 o successive",
  };

  var root = document.documentElement;
  root.classList.add("js");

  // arch: "arm", "x86" o "ignota" (Safari e Firefox non la dicono); null finché non si sa.
  // failed: GitHub non ha risposto, e restano i link alla pagina della release.
  var state = { platform: "other", release: null, macFlow: "firmata", arch: null, failed: false };
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Annunci per i lettori di schermo ─────────────────────

  var announcer = document.getElementById("annunci");
  function announce(text) {
    if (!announcer) return;
    // Svuotare prima fa ripetere l'annuncio anche quando il testo è lo stesso.
    announcer.textContent = "";
    setTimeout(function () {
      announcer.textContent = text;
    }, 50);
  }

  // ── Che sistema ha il visitatore ─────────────────────────

  function detectPlatform() {
    var ua = navigator.userAgent || "";
    var uaData = navigator.userAgentData;
    var platform = (uaData && uaData.platform) || navigator.platform || "";
    if (/Android|iPhone|iPod/i.test(ua)) return "mobile";
    // Safari su iPad si presenta come un Mac: lo tradisce il touch.
    if (/iPad/.test(ua) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) return "mobile";
    if (/Mac/i.test(platform)) return "mac";
    if (/Win/i.test(platform)) return "win";
    if (/CrOS/i.test(ua)) return "other";
    if (/Linux|X11/i.test(platform) || /Linux/i.test(ua)) return "linux";
    return "other";
  }

  // Solo Chrome ed Edge dicono l'architettura; Safari e Firefox scrivono
  // «Intel Mac OS X» anche sui Mac con chip Apple, quindi lì non si sa.
  function detectMacArchitecture() {
    var uaData = navigator.userAgentData;
    if (!uaData || typeof uaData.getHighEntropyValues !== "function") {
      return Promise.resolve(null);
    }
    return uaData
      .getHighEntropyValues(["architecture"])
      .then(function (values) {
        return values && values.architecture ? values.architecture : null;
      })
      .catch(function () {
        return null;
      });
  }

  // ── L'ultima release ─────────────────────────────────────

  function isRelease(value) {
    return !!(value && typeof value.tag === "string" && value.assets && typeof value.assets === "object");
  }

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var cached = JSON.parse(raw);
      if (!cached || Date.now() - cached.at > CACHE_MS || !isRelease(cached.release)) {
        sessionStorage.removeItem(CACHE_KEY);
        return null;
      }
      return cached.release;
    } catch (e) {
      return null;
    }
  }

  function writeCache(release) {
    // Nella prima mezz'ora la CI può star ancora caricando i file: una release
    // incompleta così giovane non si tiene, e alla prossima visita si richiede.
    // Più tardi un file mancante resta mancante (una build fallita).
    var incomplete = Object.keys(ASSETS).some(function (key) { return !release.assets[key]; });
    if (incomplete && Date.now() - Date.parse(release.date) < 30 * 60 * 1000) return;
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), release: release }));
    } catch (e) {
      /* sessionStorage può mancare (navigazione privata): non serve */
    }
  }

  function fetchLatest() {
    var cached = readCache();
    if (cached) return Promise.resolve(cached);
    if (!window.fetch) return Promise.reject(new Error("fetch non disponibile"));

    var controller = window.AbortController ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, 8000)
      : null;

    return fetch(API, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller ? controller.signal : undefined,
    })
      .then(function (response) {
        // 403 e 429: finite le 60 richieste all'ora per indirizzo.
        if (!response.ok) throw new Error("GitHub ha risposto " + response.status);
        return response.json();
      })
      .then(function (data) {
        var release = {
          tag: String(data.tag_name || ""),
          date: data.published_at,
          assets: {},
        };
        (data.assets || []).forEach(function (asset) {
          Object.keys(ASSETS).forEach(function (key) {
            if (!release.assets[key] && ASSETS[key].test(asset.name)) {
              release.assets[key] = {
                name: asset.name,
                size: asset.size,
                url: asset.browser_download_url,
              };
            }
          });
        });
        writeCache(release);
        return release;
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });
  }

  // «v0.2.48» → «0.2.48»; un tag senza numero di versione dà "".
  function versionOf(release) {
    var match = /(\d+(?:\.\d+)+)/.exec((release && release.tag) || "");
    return match ? match[1] : "";
  }

  // Confronta due versioni "x.y.z"; una parte mancante vale 0.
  function compareVersions(a, b) {
    var pa = a.split(".").map(function (n) {
      return parseInt(n, 10) || 0;
    });
    var pb = b.split(".").map(function (n) {
      return parseInt(n, 10) || 0;
    });
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var diff = (pa[i] || 0) - (pb[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  }

  function formatSize(bytes) {
    if (!bytes) return "";
    var mb = bytes / (1024 * 1024);
    return (mb < 10 ? mb.toFixed(1) : Math.round(mb)).toString().replace(".", ",") + " MB";
  }

  function formatDate(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
    } catch (e) {
      return "";
    }
  }

  function applyRelease(release) {
    state.release = release;
    var version = versionOf(release);

    document.querySelectorAll("[data-asset]").forEach(function (link) {
      var asset = release.assets[link.getAttribute("data-asset")];
      if (asset) link.href = asset.url;
    });

    // Quello che dipende da un file che questa release non ha (il .dmg per
    // Intel) si scambia con la sua spiegazione.
    document.querySelectorAll("[data-needs-asset]").forEach(function (el) {
      el.hidden = !release.assets[el.getAttribute("data-needs-asset")];
    });
    document.querySelectorAll("[data-without-asset]").forEach(function (el) {
      el.hidden = !!release.assets[el.getAttribute("data-without-asset")];
    });

    // Il suggerimento «si apre la pagina di GitHub» sparisce solo dove tutti
    // i link visibili sono diretti.
    document.querySelectorAll("[data-platform-card]").forEach(function (card) {
      var links = Array.prototype.filter.call(card.querySelectorAll("[data-asset]"), function (link) {
        return !link.closest("[hidden]");
      });
      var direct = links.every(function (link) {
        return !!release.assets[link.getAttribute("data-asset")];
      });
      card.classList.toggle("has-direct", links.length > 0 && direct);
    });

    document.querySelectorAll("[data-size]").forEach(function (el) {
      var asset = release.assets[el.getAttribute("data-size")];
      if (asset && asset.size) {
        el.textContent = formatSize(asset.size);
        el.hidden = false;
      }
    });

    // Nei comandi Linux il nome vero del file invece di Lettera_*.
    document.querySelectorAll("[data-filename]").forEach(function (el) {
      var asset = release.assets[el.getAttribute("data-filename")];
      if (asset) el.textContent = asset.name;
    });

    var date = formatDate(release.date);
    document.querySelectorAll("[data-version]").forEach(function (el) {
      el.textContent = version;
    });
    document.querySelectorAll("[data-release-date]").forEach(function (el) {
      el.textContent = date;
    });
    if (version && date) {
      document.querySelectorAll("[data-release-meta]").forEach(function (el) {
        el.hidden = false;
      });
    }

    document.querySelectorAll("[data-versione-ignota]").forEach(function (el) {
      el.hidden = true;
    });
    if (version && compareVersions(version, SIGNED_SINCE) < 0) setMacFlow("vecchia");
    setupHero();
  }

  function setMacFlow(flow) {
    state.macFlow = flow;
    document.querySelectorAll("[data-mac-flow]").forEach(function (el) {
      el.hidden = el.getAttribute("data-mac-flow") !== flow;
    });
    // Arrivati da un link a una domanda dell'altro flusso: si resta sulla scheda.
    var id = idFromHash(location.hash);
    var target = id ? document.getElementById(id) : null;
    if (target && target.closest("[data-mac-flow][hidden]")) {
      var shown = reveal(id);
      if (shown) shown.scrollIntoView();
    }
  }

  // ── Il pulsante principale ───────────────────────────────

  function setupHero() {
    setupHeroButton();
    syncMenuScarica();
  }

  function setupHeroButton() {
    var platform = state.platform;
    var button = document.getElementById("hero-download");
    var label = document.getElementById("hero-download-label");
    var share = document.getElementById("hero-share");
    var meta = document.getElementById("hero-meta");
    if (!button || !label) return;

    var intel = platform === "mac" && state.arch === "x86";
    var key = intel ? "macintel" : HERO_ASSET[platform] || null;
    var asset = key && state.release ? state.release.assets[key] : null;
    // Un Mac Intel e una release senza il .dmg per Intel: al posto delle
    // istruzioni per aprirla, l'avviso.
    var intelMissing = intel && !!state.release && !asset;
    var heroFor = intelMissing ? "mac-intel" : platform;

    document.querySelectorAll("[data-platform-card]").forEach(function (card) {
      card.classList.toggle("is-current", card.getAttribute("data-platform-card") === platform);
    });
    document.querySelectorAll("[data-hero-for]").forEach(function (el) {
      el.hidden = el.getAttribute("data-hero-for") !== heroFor;
    });

    // Safari e Firefox non dicono il processore: il pulsante dà il file per chip Apple, e sotto c'è quello per Intel.
    var alt = document.getElementById("hero-alt");
    var altLink = document.getElementById("hero-alt-link");
    var intelAsset = state.release ? state.release.assets.macintel : null;
    if (alt && altLink) {
      alt.hidden = !(platform === "mac" && state.arch === "ignota" && intelAsset);
      if (intelAsset) {
        altLink.href = intelAsset.url;
        altLink.setAttribute("data-asset", "macintel");
      }
    }

    if (platform === "mobile") {
      button.hidden = true;
      if (share) share.hidden = false;
      if (meta) meta.hidden = true;
      return;
    }

    button.classList.toggle("is-unavailable", intelMissing);
    if (intelMissing) {
      label.textContent = "La versione per Intel non c'è ancora";
    } else if (key && !asset && state.failed) {
      // Senza il link diretto il pulsante porta alla scelta qui sotto: non promette un download.
      label.textContent = "Scegli il file per " + PLATFORM_LABEL[platform];
    } else if (key) {
      label.textContent =
        platform === "linux" ? "Scarica per Linux (AppImage)" : "Scarica per " + PLATFORM_LABEL[platform];
    } else {
      label.textContent = "Scegli il tuo sistema";
    }

    if (asset) {
      // Con il link diretto il clic scarica il file; senza, porta alla scelta qui sotto.
      button.href = asset.url;
      button.setAttribute("data-asset", key);
      if (meta) {
        var parts = [];
        var version = versionOf(state.release);
        if (version) parts.push(document.createTextNode("Versione " + version));
        var req = document.createTextNode(ASSET_REQ[key]);
        // Dove il browser non dice il processore, il requisito porta a come controllarlo.
        if (platform === "mac" && state.arch === "ignota") {
          var check = document.createElement("a");
          check.href = "#mac-intel";
          check.appendChild(req);
          req = check;
        }
        parts.push(req);
        if (asset.size) parts.push(document.createTextNode(formatSize(asset.size)));
        meta.textContent = "";
        parts.forEach(function (part, i) {
          if (i) meta.appendChild(document.createTextNode(" · "));
          meta.appendChild(part);
        });
        meta.hidden = false;
      }
    } else {
      button.href = intelMissing ? "#mac-intel" : "#scarica";
      button.removeAttribute("data-asset");
      if (meta) meta.hidden = true;
    }
  }

  function setupMacArchitecture() {
    detectMacArchitecture().then(function (arch) {
      state.arch = arch || "ignota";
      setupHero();
    });
  }

  function setupShare() {
    var share = document.getElementById("hero-share");
    var fallback = document.getElementById("share-fallback");
    var urlBox = document.getElementById("share-url");
    if (!share) return;
    var url = location.href.split("#")[0];

    function showUrl() {
      if (!fallback || !urlBox) return;
      urlBox.textContent = url;
      fallback.hidden = false;
    }

    function copy() {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () {
          announce("Link copiato: incollalo dove vuoi e aprilo dal computer.");
          showUrl();
        }, showUrl);
      } else {
        showUrl();
      }
    }

    share.addEventListener("click", function () {
      if (navigator.share) {
        navigator
          .share({ title: "Lettera", text: "Lettera, un editor per chi scrive", url: url })
          .catch(function (error) {
            // Annullato da chi usa il telefono: va bene così. Gli altri errori ripiegano sulla copia.
            if (!error || error.name !== "AbortError") copy();
          });
        return;
      }
      copy();
    });
  }

  // ── Il menu ──────────────────────────────────────────────
  // Resta in alto; segna la sezione in cui sei; apre i gruppi di Funzioni e i
  // sistemi di Primo avvio; sugli schermi stretti sta dietro «Indice». Quando
  // il pulsante dell'apertura esce dallo schermo, a destra compare lo stesso
  // download (sul telefono, «Manda il link»), finché non si arriva a Scarica.

  function syncMenuScarica() {
    var menuLink = document.getElementById("menu-scarica");
    var menuLabel = document.getElementById("menu-scarica-label");
    var hero = document.getElementById("hero-download");
    var heroLabel = document.getElementById("hero-download-label");
    if (!menuLink || !menuLabel || !hero || !heroLabel) return;
    if (state.platform === "mobile") {
      menuLink.href = "#";
      menuLink.removeAttribute("data-asset");
      menuLabel.textContent = "Manda il link";
      return;
    }
    menuLink.href = hero.getAttribute("href");
    var asset = hero.getAttribute("data-asset");
    if (asset) menuLink.setAttribute("data-asset", asset);
    else menuLink.removeAttribute("data-asset");
    menuLabel.textContent = heroLabel.textContent;
    menuLink.classList.toggle("is-unavailable", hero.classList.contains("is-unavailable"));
  }

  function setupMenu() {
    var header = document.querySelector(".site-header");
    var nav = document.getElementById("site-nav");
    var indice = document.getElementById("menu-indice");
    var menuLink = document.getElementById("menu-scarica");
    if (!header || !nav) return;
    var stretto = window.matchMedia("(max-width: 1023px)");
    var mouse = window.matchMedia("(hover: hover) and (pointer: fine)");

    // Le misure del menu, per i salti alle sezioni e per ciò che resta in alto sotto di lui.
    function misura() {
      root.style.setProperty("--h-testata", header.offsetHeight + "px");
    }
    misura();
    if ("ResizeObserver" in window) new ResizeObserver(misura).observe(header);

    // Il filo sotto il menu, appena si scende.
    function scesa() {
      header.classList.toggle("is-scesa", window.scrollY > 4);
    }
    scesa();
    window.addEventListener("scroll", scesa, { passive: true });

    // «Indice», sugli schermi stretti.
    function apriIndice(aperto) {
      if (!indice) return;
      nav.classList.toggle("is-aperto", aperto);
      indice.setAttribute("aria-expanded", String(aperto));
    }
    if (indice) {
      indice.addEventListener("click", function () {
        apriIndice(!nav.classList.contains("is-aperto"));
      });
    }

    // I sottomenu.
    var voci = Array.prototype.slice.call(nav.querySelectorAll(".ha-sottomenu"));
    function chiudiTutti(tranne) {
      voci.forEach(function (voce) {
        if (voce === tranne) return;
        var button = voce.querySelector(".menu-apri");
        var lista = voce.querySelector(".sottomenu");
        button.setAttribute("aria-expanded", "false");
        lista.hidden = true;
      });
    }
    voci.forEach(function (voce) {
      var button = voce.querySelector(".menu-apri");
      var lista = voce.querySelector(".sottomenu");
      var timer = null;
      function apri(aperto) {
        if (aperto) chiudiTutti(voce);
        button.setAttribute("aria-expanded", String(aperto));
        lista.hidden = !aperto;
      }
      button.addEventListener("click", function () {
        apri(lista.hidden);
      });
      voce.addEventListener("mouseenter", function () {
        if (!mouse.matches || stretto.matches) return;
        clearTimeout(timer);
        apri(true);
      });
      voce.addEventListener("mouseleave", function () {
        if (!mouse.matches || stretto.matches) return;
        timer = setTimeout(function () {
          apri(false);
        }, 200);
      });
      voce.addEventListener("focusout", function (event) {
        if (!stretto.matches && !voce.contains(event.relatedTarget)) apri(false);
      });
    });

    // Una voce scelta chiude il menu; Esc e un clic fuori lo chiudono.
    nav.addEventListener("click", function (event) {
      if (event.target.closest && event.target.closest("a")) {
        chiudiTutti(null);
        apriIndice(false);
      }
    });
    document.addEventListener("click", function (event) {
      if (!header.contains(event.target)) {
        chiudiTutti(null);
        apriIndice(false);
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      var aperta = nav.querySelector('.menu-apri[aria-expanded="true"]');
      if (aperta) {
        chiudiTutti(null);
        aperta.focus();
      } else if (nav.classList.contains("is-aperto")) {
        apriIndice(false);
        indice.focus();
      }
    });
    stretto.addEventListener && stretto.addEventListener("change", function () {
      chiudiTutti(null);
      apriIndice(false);
    });

    // La sezione in cui sei.
    var links = {};
    nav.querySelectorAll(".menu-voce > a").forEach(function (link) {
      links[link.getAttribute("href").slice(1)] = link;
    });
    if ("IntersectionObserver" in window) {
      var corrente = null;
      var inApertura = false;
      function aMetà(id) {
        var box = document.getElementById(id).getBoundingClientRect();
        return box.top < window.innerHeight / 2 && box.bottom > window.innerHeight / 2;
      }
      var osservatore = new IntersectionObserver(
        function (voci) {
          voci.forEach(function (voce) {
            if (!voce.isIntersecting || inApertura) return;
            var link = links[voce.target.id];
            if (corrente === link) return;
            if (corrente) corrente.removeAttribute("aria-current");
            corrente = link || null;
            if (corrente) corrente.setAttribute("aria-current", "true");
          });
        },
        { rootMargin: "-45% 0px -54% 0px" }
      );
      Object.keys(links).forEach(function (id) {
        var sezione = document.getElementById(id);
        if (sezione) osservatore.observe(sezione);
      });
      // Sopra il racconto, nell'apertura, nessuna voce.
      var apertura = document.querySelector(".apertura");
      if (apertura) {
        new IntersectionObserver(
          function (voci) {
            inApertura = voci[voci.length - 1].isIntersecting;
            if (inApertura && corrente) {
              corrente.removeAttribute("aria-current");
              corrente = null;
            } else if (!inApertura && !corrente && links.racconto && aMetà("racconto")) {
              // Uscendo dall'apertura si entra nel racconto.
              corrente = links.racconto;
              corrente.setAttribute("aria-current", "true");
            }
          },
          { rootMargin: "-45% 0px -54% 0px" }
        ).observe(apertura);
      }
    }

    // Il download a destra.
    if (!menuLink || !("IntersectionObserver" in window)) return;
    var cta = document.querySelector(".apertura .cta");
    var scarica = document.getElementById("scarica");
    if (!cta || !scarica) return;
    if (state.platform === "mobile") {
      menuLink.addEventListener("click", function (event) {
        var share = document.getElementById("hero-share");
        event.preventDefault();
        if (share) share.click();
      });
    }
    syncMenuScarica();
    var visti = { cta: true, scarica: false };
    function mostra() {
      menuLink.hidden = visti.cta || visti.scarica;
    }
    new IntersectionObserver(function (voci) {
      visti.cta = voci[voci.length - 1].isIntersecting;
      mostra();
    }).observe(cta);
    // Scarica conta quando arriva a metà schermo, non quando ne spunta il bordo.
    new IntersectionObserver(
      function (voci) {
        visti.scarica = voci[voci.length - 1].isIntersecting;
        mostra();
      },
      { rootMargin: "0px 0px -50% 0px" }
    ).observe(scarica);
  }

  // ── Promemoria dopo il download ──────────────────────────

  function setupAfterDownload() {
    document.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest("a[data-asset]") : null;
      if (!link || !state.release) return;
      var key = link.getAttribute("data-asset");
      if (!state.release.assets[key]) return;
      // Dal telefono il file si scarica lo stesso, ma i passaggi servono al computer.
      var platform = state.platform === "mobile" ? "mobile" : ASSET_PLATFORM[key];
      var template = document.getElementById("after-" + platform);
      // Dal menu il promemoria compare sotto il pulsante dell'apertura, e la pagina ci torna.
      var scope = link.closest("[data-after-download-scope]") ||
        (link.id === "menu-scarica" ? document.querySelector(".apertura .cta") : null);
      var slot = scope ? scope.querySelector("[data-after-download]") : null;
      if (!template || !slot) return;

      // Niente preventDefault: il download parte come sempre.
      document.querySelectorAll("[data-after-download]").forEach(function (el) {
        if (el !== slot) {
          el.hidden = true;
          el.textContent = "";
        }
      });
      slot.textContent = "";
      slot.appendChild(template.content.cloneNode(true));
      slot.querySelectorAll("[data-mac-flow]").forEach(function (el) {
        el.hidden = el.getAttribute("data-mac-flow") !== state.macFlow;
      });
      slot.hidden = false;
      slot.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
      announce(
        platform === "mobile"
          ? "Questo file serve al computer: apri la pagina dal Mac o dal PC."
          : "Download avviato. Sotto il pulsante ci sono i passaggi per aprire Lettera."
      );
    });
  }

  // ── Schede del primo avvio e link interni ────────────────

  var tabs = [];
  var panels = [];

  function selectTab(index, options) {
    options = options || {};
    tabs.forEach(function (tab, i) {
      var selected = i === index;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      if (panels[i]) panels[i].hidden = !selected;
    });
    if (options.focus) tabs[index].focus();
    if (options.updateHash && history.replaceState) {
      history.replaceState(null, "", "#" + panels[index].id);
    }
  }

  function tabIndexFor(platform) {
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute("data-platform") === platform) return i;
    }
    return -1;
  }

  function idFromHash(hash) {
    try {
      return decodeURIComponent((hash || "").replace(/^#/, ""));
    } catch (e) {
      return "";
    }
  }

  // Rende visibile l'elemento con quell'id: apre la sua scheda e, se è una
  // domanda (o sta dentro una domanda), la apre. Restituisce l'elemento da
  // raggiungere: la scheda intera, se il bersaglio appartiene all'altro
  // flusso macOS e resta nascosto.
  function reveal(id) {
    var target = id ? document.getElementById(id) : null;
    if (!target) return null;
    var panel = target.closest('[role="tabpanel"]');
    var index = panel ? panels.indexOf(panel) : -1;
    if (index >= 0) selectTab(index);
    if (target.closest("[data-mac-flow][hidden]")) return panel;
    var details = target.closest("details");
    if (details) details.open = true;
    return target;
  }

  function setupTabs(initial) {
    var tablist = document.querySelector('[role="tablist"]');
    if (!tablist) return;
    tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    panels = tabs.map(function (tab) {
      var panel = document.getElementById(tab.getAttribute("aria-controls"));
      // Senza script i pannelli sono sezioni normali: i ruoli servono solo con le schede.
      if (panel) {
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", tab.id);
        panel.tabIndex = 0;
      }
      return panel;
    });

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        selectTab(i, { updateHash: true });
      });
      tab.addEventListener("keydown", function (event) {
        var next = null;
        if (event.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (event.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          selectTab(next, { focus: true, updateHash: true });
        }
      });
    });

    var start = tabIndexFor(initial);
    selectTab(start >= 0 ? start : 0);

    // Arrivando da un link diretto il bersaglio era nascosto quando il
    // browser ha cercato l'ancora: si mostra e si raggiunge subito.
    var fromHash = reveal(idFromHash(location.hash));
    if (fromHash) {
      // Un salto, non lo scorrimento animato della pagina: al caricamento il
      // layout si assesta mentre l'animazione è in corso e il bersaglio scappa.
      var html = document.documentElement;
      html.style.scrollBehavior = "auto";
      fromHash.scrollIntoView();
      html.style.scrollBehavior = "";
    }

    // Ogni link interno apre la scheda o la domanda giusta prima che il
    // browser scorra fin lì.
    document.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var id = idFromHash(link.getAttribute("href"));
      var shown = reveal(id);
      if (shown && shown.id !== id) {
        event.preventDefault();
        shown.scrollIntoView();
      }
    });

    window.addEventListener("hashchange", function () {
      var id = idFromHash(location.hash);
      var shown = reveal(id);
      if (shown && shown.id !== id) shown.scrollIntoView();
    });
  }

  // ── Copia dei comandi ────────────────────────────────────

  function setupCopyButtons() {
    if (!navigator.clipboard || !window.isSecureContext) return;
    document.querySelectorAll(".code").forEach(function (block) {
      var button = block.querySelector(".copy");
      var pre = block.querySelector("pre");
      if (!button || !pre) return;
      button.hidden = false;
      var timer = null;
      button.addEventListener("click", function () {
        navigator.clipboard.writeText(pre.textContent.trim()).then(
          function () {
            button.textContent = "Copiato";
            announce("Comando copiato.");
          },
          function () {
            button.textContent = "Selezionalo e copia";
          }
        );
        clearTimeout(timer);
        timer = setTimeout(function () {
          button.textContent = "Copia";
        }, 2500);
      });
    });
  }

  // ── Avvio ────────────────────────────────────────────────

  state.platform = detectPlatform();
  // Anche per racconto.js, che scrive le scorciatoie con i tasti del sistema.
  document.documentElement.dataset.sistema = state.platform;
  setupHero();
  setupShare();
  setupMenu();
  setupAfterDownload();
  if (state.platform === "mac") setupMacArchitecture();
  setupTabs(state.platform === "win" || state.platform === "linux" ? state.platform : "mac");
  setupCopyButtons();

  fetchLatest()
    .then(applyRelease)
    .catch(function () {
      // Restano i link alla pagina della release, con il nome del file da prendere.
      state.failed = true;
      setupHero();
    });
})();
