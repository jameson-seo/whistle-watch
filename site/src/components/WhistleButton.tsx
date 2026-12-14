// The index button: a referee's whistle that blows when pressed (it tips, shakes and
// sends out sound waves) while the index opens. Pressing it again closes the index.
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

gsap.registerPlugin(useGSAP);

export function WhistleButton({ onBlow, expanded }: { onBlow: () => void; expanded: boolean }) {
  const root = useRef<HTMLButtonElement>(null);
  const { contextSafe } = useGSAP({ scope: root });

  const blow = contextSafe(() => {
    onBlow(); // never wait on the animation to open or close
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const q = gsap.utils.selector(root);
    gsap.killTweensOf(q(".w-body, .w-wave"));
    gsap.timeline({ defaults: { ease: "power2.out" } })
      .to(q(".w-body"), { rotation: -16, scale: 1.08, duration: 0.12, transformOrigin: "40% 60%" })
      .to(q(".w-body"), { x: 1.5, duration: 0.05, repeat: 5, yoyo: true, ease: "none" })
      .fromTo(q(".w-wave"), { opacity: 1, scale: 0.4, x: 0 },
        { opacity: 0, scale: 1.5, x: 6, duration: 0.5, stagger: 0.07, transformOrigin: "0% 50%" }, 0.1)
      .to(q(".w-body"), { rotation: 0, scale: 1, x: 0, duration: 0.4, ease: "back.out(3)" }, 0.42);
  });

  const wobble = contextSafe(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(gsap.utils.selector(root)(".w-body"), { rotation: 0 },
      { keyframes: { rotation: [-8, 6, -3, 0] }, duration: 0.5, transformOrigin: "40% 60%" });
  });

  return (
    <button ref={root} className="whistle-btn" onClick={blow} onMouseEnter={wobble}
      aria-haspopup="dialog" aria-expanded={expanded} aria-label={expanded ? "Close the index" : "Open the index of all sections"}>
      <svg viewBox="0 0 48 40" aria-hidden className="whistle-svg">
        <g className="w-body">
          <circle cx="16" cy="24" r="11" fill="var(--amber)" />
          <path d="M16 13 H36 a2.5 2.5 0 0 1 2.5 2.5 V20 a2.5 2.5 0 0 1 -2.5 2.5 H22 Z" fill="var(--amber)" />
          <circle cx="16" cy="24" r="4" fill="var(--bg)" />
          <circle cx="7" cy="15" r="3.2" fill="none" stroke="var(--amber)" strokeWidth="1.8" />
        </g>
        <g fill="none" stroke="var(--text)" strokeWidth="1.8" strokeLinecap="round">
          <path className="w-wave" d="M41 12 q3 5 0 10" opacity="0" />
          <path className="w-wave" d="M44 9 q4.5 8 0 16" opacity="0" />
        </g>
      </svg>
      <span className="whistle-label">{expanded ? "Close" : "Index"}</span>
    </button>
  );
}
