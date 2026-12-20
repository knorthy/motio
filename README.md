# Motio

A free, browser-based photobooth that brings back the nostalgic charm of classic photo strips—no sign-up, no app, no hassle.

## What is Motio?

Motio is a web application that turns any device with a camera into a photobooth. Snap a series of photos, customize them with stickers and designs, and walk away with a classic photo strip ready to download or print. Everything happens in your browser, keeping your photos private and your experience simple.

## Features

- **Solo & Shared Sessions** - Take strips by yourself or collaborate with someone else in real-time
- **Take Turns Mode** - Create split strips where two people shoot their halves separately and combine them online
- **Customizable Designs** - Choose from multiple layouts, frames, and design themes
- **Sticker Editor** - Add fun stickers and decorations to personalize your strips
- **Printable PDFs** - Download 4×6 print-ready PDFs optimized for home printing
- **Wall of Fame** - Share your favorite strips on a public gallery (with moderation)
- **No Installation Required** - Works instantly in any modern browser on phones, tablets, and computers
- **Privacy First** - Photos are processed locally in your browser; online storage is temporary (14 days) and optional

## Tech Stack

**Frontend:**
- Next.js 16 (React)
- TypeScript
- Tailwind CSS

**Backend:**
- Cloudflare Workers
- Durable Objects (for real-time sessions and storage)
- WebRTC (for live video in shared sessions)

## Use Cases

- Events and parties
- Creative projects
- Friend hangouts
- Digital scrapbooking
- Fun family moments
- Online meetups

## Project Structure

- `/app` - Next.js application (UI components, pages, routes)
- `/backend` - Cloudflare Workers backend (real-time sessions, storage, moderation)
- `/lib` - Shared utilities (canvas rendering, PDF generation, sheet composition)

## Open Source

Motio is open source and welcomes contributions. Found a bug or have a feature idea? Open an issue or submit a pull request.

---

**Made with ❤️ for preserving memories, one strip at a time.**
