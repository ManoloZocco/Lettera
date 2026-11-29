/**
 * The demo's fake pointer: an arrow that glides to what a scene points at
 * and pulses when it clicks. It never receives events itself.
 */
export interface Ghost {
  moveTo(x: number, y: number, ms: number, signal: AbortSignal): Promise<void>;
  press(signal: AbortSignal): Promise<void>;
  /** Shows the keys of a shortcut for a moment, the way a screencast does. */
  keys(caps: string[]): void;
  /** Where the pointer is, or null while it is out of sight. */
  position(): { x: number; y: number } | null;
  hide(): void;
}

const ARROW =
  '<svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><path d="M2 2l17 15.5-7.6.6 4.6 8.4-3.4 1.6-4.4-8.6L2 24.5z" fill="#1c1b1a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/** Waits for a Web Animation, or rejects as soon as the scene is stopped. */
function finished(animation: Animation, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const stop = () => {
      animation.cancel();
      reject(signal.reason);
    };
    signal.addEventListener("abort", stop, { once: true });
    animation.finished.then(
      () => {
        signal.removeEventListener("abort", stop);
        resolve();
      },
      () => {},
    );
  });
}

export function createGhost(doc: Document = document): Ghost {
  const el = doc.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.dataset.demoGhost = "";
  el.innerHTML = ARROW;
  Object.assign(el.style, {
    position: "fixed",
    left: "0",
    top: "0",
    zIndex: "2147483647",
    pointerEvents: "none",
    opacity: "0",
    transition: "opacity 200ms",
    filter: "drop-shadow(0 2px 3px rgba(0,0,0,.25))",
  });
  doc.body.appendChild(el);
  let x = -40;
  let y = -40;

  const badge = doc.createElement("div");
  badge.setAttribute("aria-hidden", "true");
  // Part of the stage, like the pointer: the pictures leave both out.
  badge.dataset.demoGhost = "";
  Object.assign(badge.style, {
    position: "fixed",
    left: "50%",
    bottom: "64px",
    transform: "translateX(-50%)",
    zIndex: "2147483647",
    pointerEvents: "none",
    display: "flex",
    gap: "5px",
    padding: "7px 9px",
    borderRadius: "11px",
    background: "rgba(28,27,26,.88)",
    boxShadow: "0 6px 18px rgba(0,0,0,.25)",
    font: "600 15px/1 system-ui, -apple-system, sans-serif",
    color: "#fff",
    opacity: "0",
    transition: "opacity 160ms",
  });
  doc.body.appendChild(badge);
  let badgeTimer: ReturnType<typeof setTimeout> | undefined;

  return {
    async moveTo(toX, toY, ms, signal) {
      el.style.opacity = "1";
      const animation = el.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${toX}px, ${toY}px)` }],
        { duration: ms, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" },
      );
      x = toX;
      y = toY;
      await finished(animation, signal);
    },
    async press(signal) {
      const animation = el.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(1)` },
          { transform: `translate(${x}px, ${y}px) scale(.82)` },
          { transform: `translate(${x}px, ${y}px) scale(1)` },
        ],
        { duration: 220, fill: "forwards" },
      );
      await finished(animation, signal);
    },
    keys(caps) {
      badge.replaceChildren(
        ...caps.map((cap) => {
          const key = doc.createElement("span");
          key.textContent = cap;
          Object.assign(key.style, {
            minWidth: "14px",
            padding: "4px 7px",
            border: "1px solid rgba(255,255,255,.35)",
            borderRadius: "6px",
            textAlign: "center",
          });
          return key;
        }),
      );
      badge.style.opacity = "1";
      clearTimeout(badgeTimer);
      badgeTimer = setTimeout(() => (badge.style.opacity = "0"), 1300);
    },
    position() {
      return el.style.opacity === "1" ? { x, y } : null;
    },
    hide() {
      el.style.opacity = "0";
      badge.style.opacity = "0";
    },
  };
}
