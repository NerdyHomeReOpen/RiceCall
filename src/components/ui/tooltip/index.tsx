import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Position } from '@/utils/menu-position';
import { getTooltipPosition } from '@/utils/menu-position';

const ATTRIBUTE = 'data-tooltip';
const SELECTOR = `[${ATTRIBUTE}]`;
const SHOW_DELAY = 500;

// A disabled control does not take the pointer, so the element below the pointer is what lies around it.
const findDisabledAnchor = (element: Element, { x, y }: Position): Element | undefined =>
  [...element.querySelectorAll(SELECTOR)].findLast((child) => {
    const { left, right, top, bottom } = child.getBoundingClientRect();
    return x >= left && x < right && y >= top && y < bottom && getComputedStyle(child).pointerEvents === 'none';
  });

// The one tooltip of the window. An element asks for it with data-tooltip, whose value is shown as text.
const Tooltip: React.FC = React.memo(() => {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ text: string; pointer: Position } | null>(null);
  const [position, setPosition] = useState<Position | null>(null);

  useEffect(() => {
    let anchor: Element | null = null;
    let pointer: Position | null = null;
    let isShown = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const update = () => {
      // An element that is hidden or gone takes no place.
      const text = anchor?.getClientRects().length ? anchor.getAttribute(ATTRIBUTE) : null;

      if (!text || !pointer) return hide();
      const place = pointer;
      setTooltip((current) => (current?.text === text ? current : { text, pointer: current?.pointer ?? place }));
    };

    const observer = new MutationObserver(update);

    const show = () => {
      if (!anchor) return;
      isShown = true;
      observer.observe(document, { subtree: true, childList: true, attributeFilter: [ATTRIBUTE, 'class', 'style'] });
      update();
    };

    const hide = () => {
      clearTimeout(timer);
      observer.disconnect();
      isShown = false;
      setTooltip(null);
    };

    const handlePointer = ({ target, clientX: x, clientY: y, buttons, pointerType }: PointerEvent) => {
      const element = target as Element;
      const newAnchor = pointerType === 'touch' ? null : (findDisabledAnchor(element, { x, y }) ?? element.closest(SELECTOR));
      const hasMoved = x !== pointer?.x || y !== pointer?.y;
      const isSameAnchor = newAnchor === anchor;
      pointer = { x, y };

      // The browser also repeats the last place of the pointer when the page changes below it.
      if (isSameAnchor && (isShown || !hasMoved)) return;

      hide();
      anchor = newAnchor;
      if (anchor && !buttons) timer = setTimeout(show, SHOW_DELAY);
    };

    const handlePointerOut = ({ relatedTarget }: PointerEvent) => {
      if (relatedTarget) return;
      hide();
      anchor = null;
    };

    const handleScroll = ({ target }: Event) => {
      if ((target as Node).contains(anchor)) hide();
    };

    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    document.addEventListener('pointerover', handlePointer, options);
    document.addEventListener('pointermove', handlePointer, options);
    document.addEventListener('pointerout', handlePointerOut, options);
    document.addEventListener('pointerdown', hide, options);
    document.addEventListener('keydown', hide, options);
    document.addEventListener('scroll', handleScroll, options);
    window.addEventListener('blur', hide, options);

    return () => {
      listeners.abort();
      hide();
    };
  }, []);

  useLayoutEffect(() => {
    if (!tooltip || !tooltipRef.current) return setPosition(null);
    const { offsetWidth, offsetHeight } = tooltipRef.current;
    setPosition(getTooltipPosition(tooltip.pointer, { width: offsetWidth, height: offsetHeight }, { width: window.innerWidth, height: window.innerHeight }));
  }, [tooltip]);

  if (!tooltip) return null;

  return (
    <div ref={tooltipRef} role="tooltip" className="tooltip" style={position ? { top: position.y, left: position.x } : { opacity: 0 }}>
      {tooltip.text}
    </div>
  );
});

Tooltip.displayName = 'Tooltip';

export default Tooltip;
