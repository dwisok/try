'use client';

import {
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';

type RevealTag = 'div' | 'h1' | 'h2' | 'p';

interface RevealProps {
  as?: RevealTag;
  className?: string;
  style?: CSSProperties;
  /** Trusted, author-controlled rich copy rendered via dangerouslySetInnerHTML. */
  html?: string;
  children?: ReactNode;
}

/** Scroll-reveal wrapper replicating the original `.rv` / `.in` IntersectionObserver. */
export default function Reveal({ as = 'div', className, style, html, children }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setSeen(true);
            io.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const props: HTMLAttributes<HTMLElement> & { ref: Ref<HTMLElement> } = {
    ref: (el: HTMLElement | null) => {
      ref.current = el;
    },
    className: `${className ? `${className} ` : ''}rv${seen ? ' in' : ''}`,
    style,
  };

  if (html !== undefined) {
    props.dangerouslySetInnerHTML = { __html: html };
    return createElement(as, props);
  }
  return createElement(as, props, children);
}
