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
        {/* line-drawn and tipped up, mid-blow, so it reads differently from the solid logo */}
        <g transform="rotate(-32 22 22)">
          <g className="w-body" fill="none" stroke="var(--text)" strokeWidth="2" strokeLinejoin="round">
            <path d="M14 15 H33 a2.5 2.5 0 0 1 2.5 2.5 V20 a2.5 2.5 0 0 1 -2.5 2.5 H24" />
            <circle cx="16" cy="25" r="9.5" />
            <circle cx="16" cy="25" r="3" fill="var(--amber)" stroke="none" />
            <path d="M8 18 l-3.5 -3.5" strokeLinecap="round" />
          </g>
        </g>
        <g fill="none" stroke="var(--amber)" strokeWidth="1.8" strokeLinecap="round">
          <path className="w-wave" d="M38 6 q4 3 3 8" opacity="0" />
          <path className="w-wave" d="M41 1.5 q6 5 4.5 12" opacity="0" />
        </g>
      </svg>
      <span className="whistle-label">{expanded ? "Close" : "Index"}</span>
    </button>
  );
}
