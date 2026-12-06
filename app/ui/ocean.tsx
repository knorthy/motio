const BUBBLES = [
  { left: "8%", size: 8, seconds: 14, delay: -3 },
  { left: "27%", size: 14, seconds: 18, delay: -11 },
  { left: "52%", size: 6, seconds: 12, delay: -6 },
  { left: "71%", size: 10, seconds: 16, delay: -1 },
  { left: "90%", size: 12, seconds: 20, delay: -14 },
] as const;

// The water behind every page. The whales are gone for now; only the rising bubbles are left.
export default function Ocean() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden text-wine">
      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="bubble absolute bottom-0 rounded-full bg-current opacity-50 motion-reduce:hidden"
          style={{ left: b.left, width: b.size, height: b.size, animationDuration: `${b.seconds}s`, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}
