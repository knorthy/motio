# Moderator Guide

## Enabling Full-Resolution Downloads

As a moderator, you can download full-resolution versions of photo strips posted on the wall.

### Setup

1. Open your browser console (F12 or right-click → Inspect → Console)
2. Run the following command, replacing `YOUR_ADMIN_KEY` with your actual admin key:

```javascript
localStorage.setItem('motio-admin-token', 'YOUR_ADMIN_KEY');
```

3. Refresh the page

The admin key should match the `WALL_ADMIN` environment variable set in your Cloudflare Workers backend.

### Using the Download Feature

Once configured:

1. Visit the wall of fame on the home page
2. Click any photo strip to open it in the modal
3. You'll see a **"Download Full"** button (only visible to moderators)
4. Click it to download the full-resolution version

The download button only appears if:
- You have set the admin token in localStorage
- The strip has an associated pair ID (strips from take-turns sessions)

### Notes

- Solo booth strips (strip, meme, song, flip) don't have pair IDs in the current implementation, so they won't have the download button yet
- The admin token is stored in your browser's localStorage and persists across sessions
- To remove moderator access, run: `localStorage.removeItem('motio-admin-token')`

### Backend Changes

The backend has been updated to:
- Store `pairId` with wall entries when users feature their strips
- Include `pairId` in the wall API response
- Accept `pairId` when posting strips to the wall

The moderator download feature fetches the original photos from the `/pairs/{pairId}` endpoint and reconstructs the full-resolution strip client-side.
