import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Reveal({ as: Tag = 'div', children, className = '', delay = 0, y = 22, ...props }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(reduced);

  useEffect(() => {
    if (shown || !ref.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const el = ref.current;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px -12px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return (
    <Tag
      ref={ref}
      className={`reveal ${shown ? 'is-in' : ''} ${className}`.trim()}
      style={{ '--rev-delay': `${delay}ms`, '--rev-y': `${y}px`, ...props.style }}
      {...props}
    >
      {children}
    </Tag>
  );
}
