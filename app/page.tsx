import Link from "next/link";
import Showcase from "./components/showcase";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 px-6 pb-8 md:flex-row md:items-start md:justify-between md:gap-16 md:pt-16">
      {/* Label header section */}
      <div className="w-full max-w-xl md:w-auto">
        {/* Care label header */}
        <div className="mb-8 inline-block bg-label p-4 stitched">
          <div className="border-b border-foreground pb-2 mb-2">
            <h1 className="text-5xl md:text-6xl lg:text-7xl">
              MOTIO
            </h1>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider">
              PHOTO MEMORIES
            </div>
          </div>
          <div className="space-y-0.5 text-[11px] uppercase tracking-wide">
            <div>100% AUTHENTIC</div>
            <div>FREE • NO SIGN-UP</div>
            <div className="text-[10px] text-fade">EST 2024</div>
          </div>
        </div>

        {/* Product description as care instructions */}
        <div className="space-y-4 mb-8">
          <div className="bg-label border border-foreground p-3">
            <div className="text-[10px] uppercase tracking-wider mb-1 text-fade">INSTRUCTIONS</div>
            <p className="text-sm leading-relaxed">
              Take four photos with your camera and keep them as a strip. Free photobooth in your browser.
            </p>
          </div>

          <div className="bg-label border border-foreground p-3">
            <div className="text-[10px] uppercase tracking-wider mb-1 text-fade">FEATURES</div>
            <p className="text-sm leading-relaxed">
              Solo or long distance, with songs and memes, or as a flipbook.
            </p>
          </div>
        </div>

        {/* Sizing chart style booth picker */}
        <div className="flex items-center gap-4 mb-6">
          <Link href="/booth" className="btn">
            START BOOTH
          </Link>
          
          {/* Barcode decoration */}
          <div className="barcode h-8" aria-hidden="true">
            <span style={{ height: "100%" }}></span>
            <span style={{ height: "60%" }}></span>
            <span style={{ height: "100%" }}></span>
            <span style={{ height: "80%" }}></span>
            <span style={{ height: "100%" }}></span>
            <span style={{ height: "70%" }}></span>
            <span style={{ height: "100%" }}></span>
            <span style={{ height: "90%" }}></span>
            <span style={{ height: "100%" }}></span>
          </div>
        </div>

        {/* Size chart aesthetic */}
        <div className="inline-block bg-label border border-foreground p-2 text-[10px]">
          <div className="grid grid-cols-3 gap-x-4 gap-y-1 font-bold uppercase tracking-wider">
            <div>SIZE</div>
            <div>TYPE</div>
            <div>QTY</div>
            <div className="text-fade">S</div>
            <div className="text-fade">SOLO</div>
            <div className="text-fade">4</div>
            <div className="text-fade">M</div>
            <div className="text-fade">SHARED</div>
            <div className="text-fade">8</div>
            <div className="text-fade">L</div>
            <div className="text-fade">FLIPBOOK</div>
            <div className="text-fade">30</div>
          </div>
        </div>
      </div>

      {/* Sample strip with halftone */}
      <div className="label-float">
        <Showcase />
      </div>
    </main>
  );
}

