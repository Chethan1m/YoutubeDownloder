import ytdl from 'ytdl-core';
import { PassThrough } from 'stream';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { videoId, itag } = req.query;

    if (!videoId) {
        return res.status(400).json({ error: 'No video ID provided' });
    }

    try {
        const url = `https://www.youtube.com/watch?v=${videoId}`;
        const info = await ytdl.getInfo(url);

        res.setHeader('Access-Control-Allow-Origin', '*');

        const chosenFormat = itag
            ? info.formats.find(f => f.itag === parseInt(itag))
            : ytdl.chooseFormat(info.formats, { quality: 'highest' });

        if (!chosenFormat) {
            return res.status(500).json({ error: 'Could not find suitable format' });
        }

        const filename = `${info.videoDetails.title.replace(/[^a-zA-Z0-9]/g, '_')}.${chosenFormat.ext}`;

        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Length', chosenFormat.contentLength || 0);

        const downloadStream = ytdl.downloadFromInfo(info, {
            format: chosenFormat,
        });

        downloadStream.on('error', (err) => {
            console.error('Download stream error:', err);
          if (!res.headersSent) {
            res.status(500).json({ error: 'Download failed' });
          }
        });

        downloadStream.pipe(res);

    } catch (error) {
        console.error('Download error:', error.message);
        if (!res.headersSent) {
            return res.status(500).json({ error: `Download failed: ${error.message}` });
        }
    }
}