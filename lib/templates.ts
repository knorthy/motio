// Made by scripts/make-templates.py, which also draws or fits the pictures. Change that script, not this file.
// Each template is a picture with see-through holes; the photos go in the holes, the picture on top.
// A template has its own sheet size (w, h) and photo spots for each layout it suits; photos are taken in the
// holes' shape. It is offered only for those layouts, and for the flipbook only if it has a `flip` page.

import headlineClassic from "@/app/assets/phototemp/strips/headline-classic.png";
import headlineThree from "@/app/assets/phototemp/strips/headline-three.png";
import headlineDouble from "@/app/assets/phototemp/strips/headline-double.png";
import headlineGrid from "@/app/assets/phototemp/strips/headline-grid.png";
import headlineWide from "@/app/assets/phototemp/strips/headline-wide.png";
import headlineSquare from "@/app/assets/phototemp/strips/headline-square.png";
import headlineFlip from "@/app/assets/phototemp/flip/headline.png";
import receiptClassic from "@/app/assets/phototemp/strips/receipt-classic.png";
import receiptThree from "@/app/assets/phototemp/strips/receipt-three.png";
import receiptDouble from "@/app/assets/phototemp/strips/receipt-double.png";
import receiptGrid from "@/app/assets/phototemp/strips/receipt-grid.png";
import receiptWide from "@/app/assets/phototemp/strips/receipt-wide.png";
import receiptSquare from "@/app/assets/phototemp/strips/receipt-square.png";
import receiptFlip from "@/app/assets/phototemp/flip/receipt.png";
import ticketClassic from "@/app/assets/phototemp/strips/ticket-classic.png";
import ticketThree from "@/app/assets/phototemp/strips/ticket-three.png";
import ticketDouble from "@/app/assets/phototemp/strips/ticket-double.png";
import ticketGrid from "@/app/assets/phototemp/strips/ticket-grid.png";
import ticketWide from "@/app/assets/phototemp/strips/ticket-wide.png";
import ticketSquare from "@/app/assets/phototemp/strips/ticket-square.png";
import ticketFlip from "@/app/assets/phototemp/flip/ticket.png";
import boardingClassic from "@/app/assets/phototemp/strips/boarding-classic.png";
import boardingThree from "@/app/assets/phototemp/strips/boarding-three.png";
import boardingDouble from "@/app/assets/phototemp/strips/boarding-double.png";
import boardingGrid from "@/app/assets/phototemp/strips/boarding-grid.png";
import boardingWide from "@/app/assets/phototemp/strips/boarding-wide.png";
import boardingSquare from "@/app/assets/phototemp/strips/boarding-square.png";
import boardingFlip from "@/app/assets/phototemp/flip/boarding.png";
import airmailClassic from "@/app/assets/phototemp/strips/airmail-classic.png";
import airmailThree from "@/app/assets/phototemp/strips/airmail-three.png";
import airmailDouble from "@/app/assets/phototemp/strips/airmail-double.png";
import airmailGrid from "@/app/assets/phototemp/strips/airmail-grid.png";
import airmailWide from "@/app/assets/phototemp/strips/airmail-wide.png";
import airmailSquare from "@/app/assets/phototemp/strips/airmail-square.png";
import airmailFlip from "@/app/assets/phototemp/flip/airmail.png";
import denimstarThree from "@/app/assets/phototemp/strips/denimstar-three.png";
import denimstarFlip from "@/app/assets/phototemp/flip/denimstar.png";
import cardsDouble from "@/app/assets/phototemp/strips/cards-double.png";
import cardsGrid from "@/app/assets/phototemp/strips/cards-grid.png";

export type Box = { x: number; y: number; w: number; h: number };
export type Template = {
  name: string;
  paper: string;
  ink: string;
  strips: Partial<Record<string, { src: string; w: number; h: number; frames: Box[] }>>;
  flip?: { src: string; photo: Box; number: { x: number; y: number; font: string; color: string } };
};

export const TEMPLATES: Record<string, Template> = {
  headline: {
    name: "Headline",
    paper: "#ddd9d1",
    ink: "#26282b",
    strips: {
      classic: { src: headlineClassic.src, w: 600, h: 1800, frames: [{ x: 69, y: 219, w: 462, h: 346 }, { x: 69, y: 577, w: 462, h: 346 }, { x: 69, y: 987, w: 462, h: 346 }, { x: 69, y: 1345, w: 462, h: 346 }] },
      three: { src: headlineThree.src, w: 600, h: 1430, frames: [{ x: 72, y: 219, w: 456, h: 342 }, { x: 72, y: 573, w: 456, h: 342 }, { x: 72, y: 979, w: 456, h: 342 }] },
      double: { src: headlineDouble.src, w: 600, h: 1540, frames: [{ x: 60, y: 219, w: 480, h: 600 }, { x: 60, y: 831, w: 480, h: 600 }] },
      grid: { src: headlineGrid.src, w: 1200, h: 1360, frames: [{ x: 79, y: 213, w: 515, h: 515 }, { x: 606, y: 213, w: 515, h: 515 }, { x: 79, y: 740, w: 515, h: 515 }, { x: 606, y: 740, w: 515, h: 515 }] },
      wide: { src: headlineWide.src, w: 900, h: 1650, frames: [{ x: 102, y: 257, w: 697, h: 392 }, { x: 102, y: 663, w: 697, h: 392 }, { x: 102, y: 1131, w: 697, h: 392 }] },
      square: { src: headlineSquare.src, w: 600, h: 1800, frames: [{ x: 67, y: 218, w: 466, h: 466 }, { x: 67, y: 696, w: 466, h: 466 }, { x: 67, y: 1226, w: 466, h: 466 }] },
    },
    flip: { src: headlineFlip.src, photo: { x: 456, y: 22, w: 704, h: 528 }, number: { x: 226, y: 536, font: "bold 34px Georgia, serif", color: "#26282b" } },
  },
  receipt: {
    name: "Receipt",
    paper: "#f7f7f5",
    ink: "#181818",
    strips: {
      classic: { src: receiptClassic.src, w: 600, h: 1800, frames: [{ x: 72, y: 250, w: 456, h: 342 }, { x: 72, y: 606, w: 456, h: 342 }, { x: 72, y: 962, w: 456, h: 342 }, { x: 72, y: 1318, w: 456, h: 342 }] },
      three: { src: receiptThree.src, w: 600, h: 1430, frames: [{ x: 76, y: 250, w: 449, h: 337 }, { x: 76, y: 601, w: 449, h: 337 }, { x: 76, y: 952, w: 449, h: 337 }] },
      double: { src: receiptDouble.src, w: 600, h: 1540, frames: [{ x: 73, y: 250, w: 454, h: 568 }, { x: 73, y: 832, w: 454, h: 568 }] },
      grid: { src: receiptGrid.src, w: 1200, h: 1360, frames: [{ x: 110, y: 244, w: 483, h: 483 }, { x: 607, y: 244, w: 483, h: 483 }, { x: 110, y: 741, w: 483, h: 483 }, { x: 607, y: 741, w: 483, h: 483 }] },
      wide: { src: receiptWide.src, w: 900, h: 1650, frames: [{ x: 107, y: 294, w: 686, h: 386 }, { x: 107, y: 696, w: 686, h: 386 }, { x: 107, y: 1099, w: 686, h: 386 }] },
      square: { src: receiptSquare.src, w: 600, h: 1800, frames: [{ x: 70, y: 251, w: 460, h: 460 }, { x: 70, y: 725, w: 460, h: 460 }, { x: 70, y: 1199, w: 460, h: 460 }] },
    },
    flip: { src: receiptFlip.src, photo: { x: 452, y: 30, w: 672, h: 504 }, number: { x: 226, y: 520, font: "bold 40px 'Courier New', monospace", color: "#181818" } },
  },
  ticket: {
    name: "Movie Ticket",
    paper: "#fbf6ea",
    ink: "#c4262e",
    strips: {
      classic: { src: ticketClassic.src, w: 600, h: 1800, frames: [{ x: 78, y: 262, w: 444, h: 333 }, { x: 78, y: 613, w: 444, h: 333 }, { x: 78, y: 964, w: 444, h: 333 }, { x: 78, y: 1315, w: 444, h: 333 }] },
      three: { src: ticketThree.src, w: 600, h: 1430, frames: [{ x: 82, y: 263, w: 435, h: 326 }, { x: 82, y: 607, w: 435, h: 326 }, { x: 82, y: 951, w: 435, h: 326 }] },
      double: { src: ticketDouble.src, w: 600, h: 1540, frames: [{ x: 78, y: 262, w: 443, h: 554 }, { x: 78, y: 834, w: 443, h: 554 }] },
      grid: { src: ticketGrid.src, w: 1200, h: 1360, frames: [{ x: 121, y: 255, w: 470, h: 470 }, { x: 608, y: 255, w: 470, h: 470 }, { x: 121, y: 742, w: 470, h: 470 }, { x: 608, y: 742, w: 470, h: 470 }] },
      wide: { src: ticketWide.src, w: 900, h: 1650, frames: [{ x: 118, y: 309, w: 663, h: 373 }, { x: 118, y: 703, w: 663, h: 373 }, { x: 118, y: 1097, w: 663, h: 373 }] },
      square: { src: ticketSquare.src, w: 600, h: 1800, frames: [{ x: 75, y: 262, w: 450, h: 450 }, { x: 75, y: 730, w: 450, h: 450 }, { x: 75, y: 1198, w: 450, h: 450 }] },
    },
    flip: { src: ticketFlip.src, photo: { x: 456, y: 46, w: 632, h: 474 }, number: { x: 388, y: 292, font: "bold 40px Arial, sans-serif", color: "#c4262e" } },
  },
  boarding: {
    name: "Boarding Pass",
    paper: "#fbfaf7",
    ink: "#b3242d",
    strips: {
      classic: { src: boardingClassic.src, w: 600, h: 1800, frames: [{ x: 59, y: 196, w: 482, h: 362 }, { x: 59, y: 574, w: 482, h: 362 }, { x: 59, y: 952, w: 482, h: 362 }, { x: 59, y: 1330, w: 482, h: 362 }] },
      three: { src: boardingThree.src, w: 600, h: 1430, frames: [{ x: 58, y: 198, w: 484, h: 363 }, { x: 58, y: 577, w: 484, h: 363 }, { x: 58, y: 956, w: 484, h: 363 }] },
      double: { src: boardingDouble.src, w: 600, h: 1540, frames: [{ x: 58, y: 201, w: 484, h: 605 }, { x: 58, y: 822, w: 484, h: 605 }] },
      grid: { src: boardingGrid.src, w: 1200, h: 1360, frames: [{ x: 68, y: 191, w: 524, h: 524 }, { x: 608, y: 191, w: 524, h: 524 }, { x: 68, y: 731, w: 524, h: 524 }, { x: 608, y: 731, w: 524, h: 524 }] },
      wide: { src: boardingWide.src, w: 900, h: 1650, frames: [{ x: 78, y: 231, w: 743, h: 418 }, { x: 78, y: 668, w: 743, h: 418 }, { x: 78, y: 1105, w: 743, h: 418 }] },
      square: { src: boardingSquare.src, w: 600, h: 1800, frames: [{ x: 58, y: 202, w: 484, h: 484 }, { x: 58, y: 702, w: 484, h: 484 }, { x: 58, y: 1202, w: 484, h: 484 }] },
    },
    flip: { src: boardingFlip.src, photo: { x: 456, y: 74, w: 600, h: 450 }, number: { x: 322, y: 180, font: "bold 24px Arial, sans-serif", color: "#23345c" } },
  },
  airmail: {
    name: "Airmail Film",
    paper: "#efe3cc",
    ink: "#c8323c",
    strips: {
      classic: { src: airmailClassic.src, w: 600, h: 1800, frames: [{ x: 74, y: 185, w: 452, h: 339 }, { x: 74, y: 546, w: 452, h: 339 }, { x: 74, y: 907, w: 452, h: 339 }, { x: 74, y: 1268, w: 452, h: 339 }] },
      three: { src: airmailThree.src, w: 600, h: 1430, frames: [{ x: 74, y: 180, w: 452, h: 339 }, { x: 74, y: 541, w: 452, h: 339 }, { x: 74, y: 902, w: 452, h: 339 }] },
      double: { src: airmailDouble.src, w: 600, h: 1540, frames: [{ x: 74, y: 190, w: 452, h: 565 }, { x: 74, y: 777, w: 452, h: 565 }] },
      grid: { src: airmailGrid.src, w: 1200, h: 1360, frames: [{ x: 72, y: 148, w: 517, h: 517 }, { x: 610, y: 148, w: 517, h: 517 }, { x: 72, y: 686, w: 517, h: 517 }, { x: 610, y: 686, w: 517, h: 517 }] },
      wide: { src: airmailWide.src, w: 900, h: 1650, frames: [{ x: 88, y: 182, w: 725, h: 408 }, { x: 88, y: 616, w: 725, h: 408 }, { x: 88, y: 1050, w: 725, h: 408 }] },
      square: { src: airmailSquare.src, w: 600, h: 1800, frames: [{ x: 74, y: 196, w: 452, h: 452 }, { x: 74, y: 670, w: 452, h: 452 }, { x: 74, y: 1144, w: 452, h: 452 }] },
    },
    flip: { src: airmailFlip.src, photo: { x: 500, y: 74, w: 560, h: 420 }, number: { x: 120, y: 470, font: "bold 52px 'Arial Black', Arial, sans-serif", color: "#c8323c" } },
  },
  denimstar: {
    name: "Denim Star",
    paper: "#22355e",
    ink: "#ffffff",
    strips: {
      three: { src: denimstarThree.src, w: 600, h: 1671, frames: [{ x: 92, y: 91, w: 415, h: 375 }, { x: 92, y: 524, w: 413, h: 374 }, { x: 92, y: 951, w: 415, h: 366 }] },
      square: { src: denimstarThree.src, w: 600, h: 1671, frames: [{ x: 92, y: 91, w: 415, h: 375 }, { x: 92, y: 524, w: 413, h: 374 }, { x: 92, y: 951, w: 415, h: 366 }] },
    },
    flip: { src: denimstarFlip.src, photo: { x: 271, y: 83, w: 813, h: 399 }, number: { x: 62, y: 522, font: "bold 22px 'Segoe Print', 'Comic Sans MS', cursive", color: "#ffffff" } },
  },
  cards: {
    name: "Trading Cards",
    paper: "#ffffff",
    ink: "#222222",
    strips: {
      double: { src: cardsDouble.src, w: 600, h: 1629, frames: [{ x: 50, y: 80, w: 507, h: 319 }, { x: 49, y: 892, w: 505, h: 325 }] },
      grid: { src: cardsGrid.src, w: 1200, h: 1695, frames: [{ x: 41, y: 85, w: 519, h: 319 }, { x: 647, y: 87, w: 512, h: 320 }, { x: 41, y: 933, w: 518, h: 327 }, { x: 648, y: 936, w: 513, h: 325 }] },
    },
  },
};
