import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Las pestañas del panel, pegadas arriba al deslizarlo. `body` es el
 * contenido del panel, y su padre, lo que se desliza. Devuelve dónde poner
 * la barra y la sección que la lleva (la barra y lo de la pestaña `tab`).
 *
 * - Marca la barra con `data-stuck` mientras está pegada: solo entonces
 *   necesita fondo, que continúa el brillo de color del panel
 *   (`--stuck-top`, a qué altura del panel queda).
 * - Al cambiar de pestaña con la barra pegada, se ve desde el principio lo de
 *   la nueva, y la barra no se mueve bajo el dedo aunque la nueva sea corta.
 */
export const useStickyTabs = (body: HTMLElement | null, tab: string) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(
    function markWhileStuck() {
      const scroller = body?.parentElement;
      const bar = barRef.current;
      if (!scroller || !bar) return;
      const update = () => {
        const distance =
          bar.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top;
        bar.toggleAttribute("data-stuck", distance < 1);
        bar.style.setProperty("--stuck-top", `${scroller.offsetTop}px`);
      };
      scroller.addEventListener("scroll", update, { passive: true });
      return () => scroller.removeEventListener("scroll", update);
    },
    [body]
  );

  useLayoutEffect(
    function showNewTabFromItsStart() {
      const section = sectionRef.current;
      const scroller = section?.parentElement?.parentElement;
      if (!section || !scroller) return;
      const isStuck = barRef.current?.hasAttribute("data-stuck");
      const { paddingBottom } = getComputedStyle(scroller);
      section.style.minHeight = isStuck
        ? `calc(${scroller.clientHeight}px - ${paddingBottom})`
        : "";
      if (isStuck) scroller.scrollTop = section.offsetTop - scroller.offsetTop;
    },
    [tab]
  );

  return { sectionRef, barRef };
};
