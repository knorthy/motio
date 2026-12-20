# Moderator Guide

## Downloading Full-Resolution Strips from the Moderate Page

As a moderator, you can download full-resolution versions of photo strips from the `/moderate` page.

### How to Download

1. Go to `/moderate` and enter your owner key (the same key as `WALL_ADMIN` in your backend)
2. You'll see all strips waiting for approval and strips already on the wall
3. For strips that have a **"Download Full"** button, click it to download the full-resolution version
4. The strip will be saved as `motio-{id}.png`

### Why Some Strips Don't Have the Download Button

The "Download Full" button only appears if:
- The strip has a `pairId` (strips from "take turns" sessions)
- Strips submitted **after** the backend was deployed with this feature

**Strips that DON'T have download buttons:**
- Strips uploaded before this feature was deployed (old submissions don't have `pairId` stored)
- Solo booth strips (strip/meme/song/flip) - these don't generate `pairId` in the current architecture

### For Old Strips

For strips without the download button, you can only save the compressed preview version by right-clicking the image and selecting "Save image as..."

### Technical Details

The backend now:
- Stores `pairId` with wall entries when users feature their strips
- Returns `pairId` in the `/wall/all` endpoint (for moderators only)
- Allows moderators to fetch original photos from `/pairs/{pairId}` endpoint

The download feature:
- Fetches the original photos using your admin key
- Reconstructs the full-resolution strip client-side using the same sheet composition library
- Downloads as PNG (full quality)

