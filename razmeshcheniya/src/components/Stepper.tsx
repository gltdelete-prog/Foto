import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { MAX_COUNT } from '../types';

type Props = {
  value: number;
  label: string;
  onChange: (delta: number) => void;
};

export function Stepper({ value, label, onChange }: Props) {
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const expected = useRef(value);
  const handled = useRef(false);
  const holdTimer = useRef<number | null>(null);
  const repeatTimer = useRef<number | null>(null);
  valueRef.current = value;
  onChangeRef.current = onChange;

  const stop = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    if (repeatTimer.current !== null) window.clearInterval(repeatTimer.current);
    holdTimer.current = null;
    repeatTimer.current = null;
  };

  useEffect(() => stop, []);

  const start = (delta: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* capture is optional */
    }
    stop();
    handled.current = true;
    expected.current = valueRef.current;
    const tick = () => {
      const next = Math.max(0, Math.min(MAX_COUNT, expected.current + delta));
      if (next === expected.current) {
        stop();
        return;
      }
      expected.current = next;
      onChangeRef.current(delta);
    };
    tick();
    holdTimer.current = window.setTimeout(() => {
      repeatTimer.current = window.setInterval(tick, 80);
    }, 350);
  };

  return (
    <div className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="step"
        aria-label={`${label}: уменьшить`}
        disabled={value <= 0}
        onPointerDown={start(-1)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
        onClick={() => {
          if (handled.current) {
            handled.current = false;
            return;
          }
          onChange(-1);
        }}
      >
        <Minus size={18} strokeWidth={2.5} />
      </button>
      <span className="step-val" key={value}>
        {value}
      </span>
      <button
        type="button"
        className="step"
        aria-label={`${label}: увеличить`}
        disabled={value >= MAX_COUNT}
        onPointerDown={start(1)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
        onClick={() => {
          if (handled.current) {
            handled.current = false;
            return;
          }
          onChange(1);
        }}
      >
        <Plus size={18} strokeWidth={2.5} />
      </button>
    </div>
  );
}
