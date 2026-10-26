/**
 * The demo's fake pointer: an arrow that glides to what a scene points at
 * and pulses when it clicks. It never receives events itself.
 */
export interface Ghost {
  moveTo(x: number, y: number, ms: number, signal: AbortSignal): Promise<void>;
  press(signal: AbortSignal): Promise<void>;
  hide(): void;
}

const ARROW =
  '<svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><path d="M2 2l17 15.5-7.6.6 4.6 8.4-3.4 1.6-4.4-8.6L2 24.5z" fill="#1c1b1a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

function abortError(): DOMException {
  return new DOMException("La scena è stata interrotta", "AbortError");
}

/** Waits for a Web Animation, or rejects as soon as the scene is stopped. */
function finished(animation: Animation, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const stop = () => {
      animation.cancel();
      reject(abortError());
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
    hide() {
      el.style.opacity = "0";
    },
  };
}
