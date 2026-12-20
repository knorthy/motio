"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { call } from "@/lib/booth-api";
import PhotoWall, { type WallItem } from "./photo-wall";

// The wall as it is on the server right now. On the home page (`quiet`) it stays out of the way until it has something to show.
export default function WallFeed({ quiet = false }: { quiet?: boolean }) {
  const [items, setItems] = useState<WallItem[] | null>(null);
  const [problem, setProblem] = useState("");
  const [adminToken, setAdminToken] = useState<string>();

  useEffect(() => {
    // Check for moderator token in localStorage
    const token = localStorage.getItem("motio-admin-token");
    if (token) setAdminToken(token);
    
    call<WallItem[]>("/wall").then(setItems, (e: Error) => setProblem(e.message));
  }, []);

  if (quiet && !items?.length) return null;
  if (problem) return <p role="alert">{problem}</p>;
  if (!items) return <p>Pinning things up…</p>;
  if (!items.length)
    return (
      <p className="text-center">
        Nothing here yet. <Link href="/booth" className="underline underline-offset-4">Make a strip</Link> and be the first.
      </p>
    );
  const wall = <PhotoWall items={items} adminToken={adminToken} />;
  if (!quiet) return <div className="min-h-0 w-full flex-1">{wall}</div>;
  return (
    <div className="flex flex-col items-center gap-4">
      <h2 className="text-2xl font-bold md:text-4xl">wall of fame</h2>
      <p className="max-w-md text-center text-sm md:text-base">Strips people chose to show off. Hover one to straighten it, tap one to see it big. Finish a strip and press &ldquo;Feature on the wall&rdquo; to add yours.</p>
      <div className="h-[min(32rem,70dvh)] w-full">{wall}</div>
    </div>
  );
}
