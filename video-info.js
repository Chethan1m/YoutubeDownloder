import ytdl from 'ytdl-core';
import { URL } from 'url';

const YOUTUBE_REGEX = /(youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([^\s&]+)/;

function extractVideoId(url) {
    const match = url.match(YOUTUBE_REGEX);
    return match ? match[2] : null;
}

function formatSize(bytes) {
    if (!bytes) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
}

function getFormatLabel(format) {
    if (format.hasAudio && format.hasVideo) {
        if (format.height >= 2160) return '4K Video (2160p) - with Audio';
        if (format.height >= 1440) return '2K Video (1440p) - with Audio';
        if (format.height >= 1080) return '1080p HD Video - with Audio';
        if (format.height >= 720) return '720p Video - with Audio';
        return `${format.height}p Video - with Audio`;
    }
    if (format.hasVideo) return `${format.height}p Video (Video only)`;
    if (format.hasAudio) return 'Audio (M4A)';
    return 'Unknown Format';
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'No URL provided' });
    }

    const videoId = extractVideoId(url);
    if (!videoId) {
        return res.status(400).json({ error: 'Invalid YouTube URL' });
    }

    try {
        const info = await ytdl.getInfo(url);

        const formats = info.formats
            .filter(f => f.itag && f.mime)
            .map(format => {
                const label = getFormatLabel(format);
                let quality = '';
                let size = '';

                if (format.height) {
                    quality = `${format.height}p`;
                    if (format.fps) quality += ` ${format.fps}fps`;
                }
                if (format.contentLength) {
                    size = formatSize(format.contentLength);
                }

                return {
                    resolution: quality || 'Audio',
                    format_id: format.format_id,
                    itag: format.itag,
                    extension: format.ext,
                    fps: format.fps,
                    filesize: format.contentLength ? formatSize(format.contentLength) : 'Unknown',
                    quality_label: label,
                    hasAudio: format.hasAudio,
                    hasVideo: format.hasVideo,
                    mime: format.mime,
                    is_audio_only: !format.hasVideo
                };
            })
            .sort((a, b) => {
                if (a.hasVideo && b.hasVideo) {
                    return b.resolution - a.resolution;
                }
                if (a.hasVideo) return -1;
                if (b.hasVideo) return 1;
                return 0;
            });

        const videoInfo = {
            id: info.videoDetails.videoId,
            title: info.videoDetails.title,
            author: info.videoDetails.author,
            thumbnail: info.videoDetails.thumbnails[0]?.url || '',
            duration: info.videoDetails.lengthSeconds,
            view_count: parseInt(info.videoDetails.viewCount, 10),
            formats: formats,
            qualities: formats
        };

        return res.status(200).json(videoInfo);
    } catch (error) {
        console.error('Error fetching video info:', error.message);
        return res.status(500).json({
            error: `Failed to analyze video: ${error.message}`
        });
    }
}