# Deployment Guide

## Quick Deploy (5 minutes)

### 1. Deploy Backend (Cloudflare Workers)

```bash
cd backend
npm install
npx wrangler login
```

Edit `wrangler.jsonc` and change:
```json
"ALLOWED_ORIGIN": "https://your-domain.com"  // Your production URL
```

Deploy:
```bash
npm run deploy
```

You'll get a URL like: `https://motio-api.your-subdomain.workers.dev`

### 2. Deploy Frontend (Vercel)

```bash
npm install -g vercel
vercel login
```

Set environment variable:
```bash
vercel env add NEXT_PUBLIC_BOOTH_API production
# Enter: https://motio-api.your-subdomain.workers.dev
```

Deploy:
```bash
vercel --prod
```

Done! Your site is live at `https://your-project.vercel.app`

## Optional: Email Notifications

If you want to send email when someone completes a shared strip:

### 1. Create Google Apps Script

1. Go to https://script.google.com
2. New Project → paste the content below
3. Project Settings → Script Properties → Add:
   - Key: `MAIL_KEY`
   - Value: (generate a random 32-character string)
4. Deploy → New deployment → Web app
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the deployment URL

**mailer.gs content:**
```javascript
function doPost(e) {
  try {
    const { key, to, link } = JSON.parse(e.postData.contents);
    if (key !== PropertiesService.getScriptProperties().getProperty('MAIL_KEY')) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false }));
    }
    
    MailApp.sendEmail({
      to: to,
      subject: 'Your shared photo strip is ready!',
      body: `Your person added their photos. View your strip at: ${link}`,
      name: 'motio'
    });
    
    return ContentService.createTextOutput(JSON.stringify({ ok: true }));
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false }));
  }
}
```

### 2. Configure Backend Secrets

```bash
cd backend
npx wrangler secret put MAIL_URL
# Paste the Google Apps Script web app URL

npx wrangler secret put MAIL_KEY
# Paste the same random string from Script Properties

npm run deploy  # Redeploy with new secrets
```

Test:
```bash
curl -H "Origin: https://your-domain.com" https://your-worker.workers.dev/features
# Should return: {"mail":true}
```

## Development Setup

### Frontend
```bash
npm install
npm run dev  # http://localhost:3000
```

### Backend
```bash
cd backend
npm install
npm run dev  # http://localhost:8787
```

### Run Tests
```bash
# Frontend tests
npm test

# Backend tests
cd backend
npm test  # All 11 tests should pass
```

## Environment Variables

### Frontend (.env.local for development)
```bash
NEXT_PUBLIC_BOOTH_API=http://localhost:8787  # Dev
# or
NEXT_PUBLIC_BOOTH_API=https://your-worker.workers.dev  # Production
```

### Backend (wrangler.jsonc)
```jsonc
{
  "vars": {
    "ALLOWED_ORIGIN": "http://localhost:3000"  // Dev
    // or "https://your-domain.com"  // Production
  }
}
```

### Backend Secrets (production only)
```bash
# Optional - for email notifications
npx wrangler secret put MAIL_URL
npx wrangler secret put MAIL_KEY
```

## Update Production

### Frontend
```bash
vercel --prod
```

### Backend
```bash
cd backend
npm run deploy
```

## Monitoring

### Cloudflare Workers Dashboard
- https://dash.cloudflare.com
- Navigate to: Workers & Pages → motio-api
- View: Analytics, Logs, Durable Objects

### Vercel Dashboard
- https://vercel.com/dashboard
- View: Deployments, Analytics, Logs

## Troubleshooting

### "Origin not allowed" error
- Check `ALLOWED_ORIGIN` in `backend/wrangler.jsonc`
- Must match your frontend URL exactly (no trailing slash)
- Redeploy backend after changing

### WebSocket connection fails
- Requires HTTPS in production (HTTP only for localhost)
- Check browser console for errors
- Verify backend URL is correct

### Email not sending
- Check both secrets are set: `MAIL_URL` and `MAIL_KEY`
- Test endpoint: `/features` should return `{"mail":true}`
- Check Google Apps Script logs for errors
- Verify email quota (100/day on free tier)

### Photos not loading
- Check browser console for CORS errors
- Verify `NEXT_PUBLIC_BOOTH_API` is set correctly
- Backend must be deployed and accessible

### Rate limit errors (429)
- Wait 60 seconds between requests
- Or adjust limits in `backend/wrangler.jsonc`:
```jsonc
"ratelimits": [
  { "name": "JOINS", "namespace_id": "1001", "simple": { "limit": 50, "period": 60 } },
  { "name": "SAVES", "namespace_id": "1002", "simple": { "limit": 10, "period": 60 } }
]
```

## Cost Tracking

### Free Tier Limits
- **Cloudflare Workers**: 100,000 requests/day
- **Cloudflare Durable Objects**: 5GB storage, included requests
- **Vercel**: 100GB bandwidth/month, unlimited deployments
- **Google Apps Script**: 100 emails/day

### Monitor Usage
1. Cloudflare Dashboard → Workers → motio-api → Analytics
2. Vercel Dashboard → Your Project → Analytics
3. Set up alerts in both dashboards

### When to Upgrade
- If you hit 100k worker requests/day regularly
- If you need more than 5GB Durable Object storage
- If Vercel bandwidth exceeds 100GB/month

**Cost after free tier:**
- Cloudflare Workers: $5/month (10M requests)
- Vercel Pro: $20/month (1TB bandwidth)

## Security Checklist

- [ ] `ALLOWED_ORIGIN` set to production URL in wrangler.jsonc
- [ ] Email secrets (if used) are strong random strings
- [ ] No secrets committed to git
- [ ] HTTPS enabled in production
- [ ] Rate limiting configured
- [ ] CORS headers restricted to your domain

## Rollback

### Frontend
```bash
vercel rollback  # Interactive, choose deployment
```

### Backend
```bash
cd backend
git checkout <previous-commit>
npm run deploy
```

## Backup

### Code
- Already backed up in git repository

### User Data
- Durable Objects auto-replicated by Cloudflare
- Data auto-expires after 14 days (by design)
- No permanent storage needed

## Performance Tips

1. **Enable Cloudflare CDN** for frontend (automatic with Vercel)
2. **Use nearest region** - Cloudflare Workers run on edge automatically
3. **Monitor cold starts** - Durable Objects hibernate when idle (normal)
4. **Optimize images** - Frontend already uses next/image for static assets

## Support

### Cloudflare Issues
- Dashboard: https://dash.cloudflare.com
- Docs: https://developers.cloudflare.com/workers
- Status: https://www.cloudflarestatus.com

### Vercel Issues  
- Dashboard: https://vercel.com/dashboard
- Docs: https://vercel.com/docs
- Status: https://www.vercel-status.com

### Need Help?
1. Check logs in respective dashboards
2. Run tests locally: `npm test` and `cd backend && npm test`
3. Verify environment variables
4. Check STATUS.md for known issues
