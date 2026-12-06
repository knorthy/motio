import Halftone from "./halftone";

// Y2K halftone art pinned behind every page, mostly in the corners and cropped by the screen edge.
export default function Decor() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden">
      <Halftone shape="star" size={320} cells={44} className="absolute -top-8 -right-24 hidden rotate-12 md:block" />
      <Halftone shape="flower" size={260} cells={52} className="absolute -bottom-16 -left-20 hidden opacity-80 md:block" />
      <Halftone shape="sparkle" size={84} cells={24} className="absolute top-24 left-[4%]" />
      <Halftone shape="sparkle" size={36} cells={16} className="absolute top-[55%] left-[1.5%]" />
      <Halftone shape="sparkle" size={96} cells={26} className="absolute right-[5%] bottom-[6%]" />
      <Halftone shape="sparkle" size={44} cells={16} className="absolute top-[18%] right-[22%] hidden md:block" />
    </div>
  );
}
