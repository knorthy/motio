// motio's two sample "guests": a pair of cherries who pose for the demo strip and flipbook.
export type Pose = "smile" | "wink" | "wow" | "love";

function Face({ x, y, pose, flip }: { x: number; y: number; pose: Pose; flip?: boolean }) {
  const eye = (dx: number, closed: boolean) =>
    closed ? (
      <path d={`M${dx - 4} 0q4 -5 8 0`} fill="none" stroke="var(--background)" strokeWidth="2.5" strokeLinecap="round" />
    ) : (
      <circle cx={dx} cy="0" r={pose === "wow" ? 4 : 3} fill="var(--background)" />
    );
  return (
    <g transform={`translate(${x} ${y})`}>
      {eye(-9, pose === "love" || (pose === "wink" && !flip))}
      {eye(9, pose === "love" || (pose === "wink" && !!flip))}
      {pose === "wow" ? (
        <circle cy="11" r="4" fill="var(--background)" />
      ) : (
        <path d="M-6 8q6 8 12 0" fill="none" stroke="var(--background)" strokeWidth="2.5" strokeLinecap="round" />
      )}
    </g>
  );
}

export default function Cherries({
  pose,
  lift = 0,
  className = "",
}: {
  pose?: Pose;
  lift?: number;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden>
      <g fill="none" stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round">
        <path d={`M34 ${52 - lift}Q42 22 66 10`} />
        <path d={`M86 ${56 + lift / 2}Q82 28 66 10`} />
      </g>
      <path d="M66 10q18 -12 34 0q-18 14 -34 0Z" fill="var(--wine)" />
      <circle cx="34" cy={72 - lift} r="23" fill="var(--cherry)" />
      <circle cx="86" cy={74 + lift / 2} r="23" fill="var(--cherry-2)" />
      {pose && (
        <>
          <Face x={34} y={69 - lift} pose={pose} />
          <Face x={86} y={71 + lift / 2} pose={pose} flip />
        </>
      )}
      {pose === "love" && (
        <path d="M60 46c-12-8-9-18-3-16 2 .6 3 3 3 3s1-2.4 3-3c6-2 9 8-3 16Z" fill="var(--wine)" />
      )}
    </svg>
  );
}
