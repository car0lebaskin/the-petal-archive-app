import { useEffect, useRef } from "react";

// Leave horizontal rails, input selection, pinch zoom and OS back gestures native.
export function useGestures(onSwipe) {
  const callback = useRef(onSwipe);
  callback.current = onSwipe;
  useEffect(() => {
    let start = null,
      axis = "",
      edge = "",
      anchor = 0,
      drag = 0,
      frame = 0;
    const main = document.querySelector("main");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const body = document.body;
    function reset() {
      start = null;
      axis = "";
      edge = "";
      drag = 0;
      cancelAnimationFrame(frame);
      delete body.dataset.edge;
      main.style.removeProperty("--pull");
      body.style.removeProperty("--light");
    }
    function down(e) {
      reset();
      if (
        e.touches.length !== 1 ||
        e.target.closest(
          "input,select,textarea,.editingChoices .choiceTile,.sheet,.hours,.rail,.scrollRow,nav,[contenteditable]",
        )
      )
        return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (x < 22 || x > innerWidth - 22) return;
      start = { x, y };
    }
    function move(e) {
      if (!start) return;
      if (e.touches.length !== 1) return reset();
      const { clientX: x, clientY: y } = e.touches[0];
      const dx = x - start.x,
        dy = y - start.y;
      if (!axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
        axis = Math.abs(dx) > 1.7 * Math.abs(dy) ? "x" : "y";
      }
      if (axis !== "y" || reduced.matches) return;
      const root = document.scrollingElement;
      const side =
        scrollY <= 1 && dy > 0
          ? "top"
          : scrollY + innerHeight >= root.scrollHeight - 2 && dy < 0
            ? "bottom"
            : "";
      if (!side) return;
      if (!edge) {
        edge = side;
        anchor = Math.abs(dy) < 30 ? start.y : y + Math.sign(-dy) * 12;
      }
      if (edge !== side) return;
      const delta =
        edge === "top" ? Math.max(0, y - anchor) : Math.min(0, y - anchor);
      drag = Math.sign(delta) * 21 * (1 - Math.exp(-Math.abs(delta) / 86));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        body.dataset.side = edge;
        body.dataset.edge = edge;
        main.style.setProperty("--pull", drag + "px");
        body.style.setProperty("--light", Math.min(1, Math.abs(drag) / 13));
      });
    }
    function up(e) {
      if (!start) return;
      const { clientX: x, clientY: y } = e.changedTouches[0];
      const dx = x - start.x,
        dy = y - start.y;
      const swipe =
        axis === "x" &&
        Math.abs(dx) > Math.max(54, innerWidth * 0.14) &&
        Math.abs(dx) > 1.7 * Math.abs(dy);
      reset();
      if (swipe) {
        if (e.cancelable) e.preventDefault();
        const before = document.querySelector(
          "main h1,.editor .rail [aria-current]",
        );
        callback.current(dx < 0 ? 1 : -1);
        if (!reduced.matches)
          requestAnimationFrame(() => {
            const after = document.querySelector(
              "main h1,.editor .rail [aria-current]",
            );
            if (before === after) return;
            const pane = document.querySelector(".editor .enter") || main;
            pane.animate(
              [
                {
                  transform: "translateX(" + -Math.sign(dx) * 22 + "px)",
                  opacity: 0.7,
                },
                { transform: "translateX(0)", opacity: 1 },
              ],
              { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" },
            );
          });
      }
    }
    const bindings = [
      ["touchstart", down],
      ["touchmove", move],
      ["touchend", up],
      ["touchcancel", reset],
      ["blur", reset],
    ];
    for (const [name, fn] of bindings)
      window.addEventListener(name, fn, { passive: name !== "touchend" });
    return () => {
      reset();
      for (const [name, fn] of bindings) window.removeEventListener(name, fn);
    };
  }, []);
}
