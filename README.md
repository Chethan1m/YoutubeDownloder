# YouTube Video Downloader (Vercel Edition)

A YouTube video downloader website that supports 4K, HD, and all quality formats.

## Features

- Download YouTube videos in 4K (2160p), HD (720p/1080p), and all available qualities
- Direct streaming download - no intermediate file storage
- Responsive dark theme UI
- Shows video title, thumbnail, and available formats

## Files

- `index.html` - Main frontend page
- `style.css` - Styling
- `script.js` - Frontend JavaScript
- `api/video-info.js` - API to get video information and available formats
- `api/download.js` - API to stream video download
- `package.json` - Node.js dependencies
- `vercel.json` - Vercel configuration

## Local Development

1. Install dependencies:
```bash
npm install ytdl-core youtube-sr
```

2. Run locally:
```bash
npm run dev
```

The site will be available at `http://localhost:5000`

## Deploy to Vercel

1. **Install Vercel CLI** (optional if using web):
```bash
npm install -g vercel
```

2. **Deploy**:
```bash
vercel
```

Or use the Vercel web dashboard:
1. Go to [vercel.com](https://vercel.com)
2. Create a new project
3. Import your Git repository
4. Vercel will automatically detect it's a Next.js/API Routes project

3. **Configure build settings** in Vercel dashboard:
   - Build Command: `npm install && npm run build`
   - Output Directory: `.`

## API Endpoints

- `POST /api/video-info` - Get video information and available qualities
- `GET /api/download` - Stream video download (parameters: videoId, itag)

## Usage

1. Open the website
2. Paste a YouTube URL in the input field
3. Click "Analyze Video"
4. Select your desired quality and click "Download"

## Disclaimer

This tool is for educational purposes. Downloading content from YouTube may violate YouTube's Terms of Service. Always ensure you have permission to use downloaded content.

## License

MIT License

Last updated: December 2026