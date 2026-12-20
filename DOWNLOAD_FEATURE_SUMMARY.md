# Full-Resolution Download Feature for Moderators

## Summary

Implemented a moderator-only feature to download full-resolution photo strips from the wall, without affecting the existing user experience.

## Changes Made

### Backend (`backend/src/index.js`)

1. **Wall.add()** - Now accepts and stores `pairId` parameter
2. **Wall.view()** - Returns `pairId` in wall item objects
3. **wall() handler** - Accepts `pairId` from POST requests when featuring strips

### Frontend

#### Type Updates
- **`app/ui/photo-wall.tsx`**: Updated `WallItem` type to include optional `pairId` field

#### Component Updates

1. **`app/components/feature-button.tsx`**
   - Accepts optional `pairId` prop
   - Sends `pairId` to backend when featuring a strip

2. **`app/components/sheet-downloads.tsx`**
   - Accepts optional `pairId` prop
   - Passes it through to FeatureButton

3. **`app/booth/turns/page.tsx`**
   - `Finished` component now receives `id` prop
   - Passes `pairId` to SheetDownloads

4. **`app/ui/wall-feed.tsx`**
   - Checks localStorage for `motio-admin-token`
   - Passes admin token to PhotoWall component

5. **`app/ui/photo-wall.tsx`**
   - Accepts optional `adminToken` prop
   - Added `downloadFullRes()` function that:
     - Fetches full strip data from `/pairs/{pairId}` endpoint
     - Reconstructs the high-resolution strip using sheet composition library
     - Downloads as PNG
   - Shows "Download Full" button in modal when:
     - Admin token is present
     - Current strip has a pairId

## How It Works

1. When a user features their strip on the wall, the `pairId` (if available) is now included in the request
2. The backend stores this `pairId` alongside the compressed preview
3. When a moderator views the wall:
   - If they have set `motio-admin-token` in localStorage
   - And click a strip with a `pairId`
   - A "Download Full" button appears in the modal
4. Clicking downloads the full-resolution version by:
   - Fetching the original photos from the pairs endpoint
   - Reconstructing the strip client-side
   - Triggering a browser download

## Limitations

- Currently only works for "take turns" strips (which have pair IDs)
- Solo booth strips (strip/meme/song/flip) don't generate pair IDs in the current architecture
- To extend this to solo strips, we'd need to either:
  - Store full-res versions on the wall (increases storage)
  - Create pair-like objects for solo strips (architecture change)

## Security

- Download button only appears when admin token is present
- Admin token is validated against `WALL_ADMIN` environment variable
- Token stored in localStorage (browser-side only, not transmitted in regular wall views)
- No changes to existing permission model

## Testing

- All backend tests pass (13/13)
- Build succeeds with no TypeScript errors
- Changes are backward compatible (pairId is optional throughout)

## Documentation

Created `MODERATOR_GUIDE.md` with setup instructions for moderators.
