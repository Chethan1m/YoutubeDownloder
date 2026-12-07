const downloadForm = document.getElementById('download-form');
const videoUrlInput = document.getElementById('video-url');
const downloadBtn = document.getElementById('download-btn');
const loading = document.getElementById('loading');
const qualitySection = document.getElementById('quality-section');
const videoThumbnail = document.getElementById('video-thumbnail');
const videoTitle = document.getElementById('video-title');
const videoAuthor = document.getElementById('video-author');
const qualityList = document.getElementById('quality-list');
const cancelBtn = document.getElementById('cancel-btn');

let currentVideoId = null;
let currentVideoData = null;

downloadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = videoUrlInput.value.trim();

    if (!isValidYouTubeUrl(url)) {
        showError('Please enter a valid YouTube URL');
        return;
    }

    const videoId = extractVideoId(url);
    if (!videoId) {
        showError('Could not extract video ID from URL');
        return;
    }

    setViewState('loading');
    currentVideoId = videoId;

    try {
        const response = await fetch('/api/video-info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url })
        });

        const data = await response.json();

        if (data.error) {
            showError(data.error);
            return;
        }

        currentVideoData = data;
        updateVideoInfo(data);
        renderQualityList(data.qualities);
        setViewState('quality');
    } catch (error) {
        console.error('Error:', error);
        showError('Failed to analyze video. Please try again.');
    }
});

cancelBtn.addEventListener('click', () => {
    setViewState('form');
});

function isValidYouTubeUrl(url) {
    const youtubeRegex = /(youtube\.com\/(watch\?v=|embed\/|v\/)|youtu\.be\/)[^\s&]+/;
    return youtubeRegex.test(url);
}

function extractVideoId(url) {
    const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([^\s&]+)/);
    return match ? match[1] : null;
}

function updateVideoInfo(data) {
    videoThumbnail.src = data.thumbnail;
    videoTitle.textContent = data.title;
    videoAuthor.textContent = `By ${data.author}`;
}

function renderQualityList(qualities) {
    qualityList.innerHTML = '';

    qualities.forEach(quality => {
        const item = document.createElement('div');
        item.className = 'quality-item';

        const sizeText = quality.filesize ? ` (${quality.filesize})` : '';

        let qualityName = quality.quality_label || quality.resolution;

        let extText = '';
        if (quality.extension && !quality.extension.includes('.')) {
            extText = ` .${quality.extension}`;
        }

        item.innerHTML = `
            <div class="quality-info">
                <div class="quality-name">${qualityName}${extText}</div>
                <div class="quality-ext">${quality.resolution}${quality.fps ? ` • ${quality.fps}fps` : ''}${sizeText}</div>
            </div>
            <button class="quality-btn download-btn" data-format="${quality.extension}" data-itag="${quality.itag || quality.format_id}" data-name="${quality.quality_label || quality.resolution}">
                Download
            </button>
        `;

        qualityList.appendChild(item);
    });

    document.querySelectorAll('.download-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            downloadVideo(currentVideoId, e.target.dataset.itag, e.target.dataset.format, e.target.dataset.name);
        });
    });
}

async function downloadVideo(videoId, itag, format, qualityName) {
    try {
        const downloadUrl = `/api/download?videoId=${encodeURIComponent(videoId)}&itag=${encodeURIComponent(itag)}`;

        const response = await fetch(downloadUrl);

        if (!response.ok) {
            const data = await response.json();
            showError(data.error || 'Download failed');
            return;
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;

        const filename = `${qualityName || 'video'}.${format || 'mp4'}`;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

    } catch (error) {
        console.error('Error:', error);
        showError('Download failed. Please try again.');
    }
}

function setViewState(state) {
    const states = {
        form: () => {
            downloadForm.classList.remove('hidden');
            loading.classList.add('hidden');
            qualitySection.classList.add('hidden');
        },
        loading: () => {
            downloadForm.classList.add('hidden');
            loading.classList.remove('hidden');
            qualitySection.classList.add('hidden');
        },
        quality: () => {
            downloadForm.classList.add('hidden');
            loading.classList.add('hidden');
            qualitySection.classList.remove('hidden');
        }
    };

    if (states[state]) {
        states[state]();
    }
}

function showError(message) {
    alert(message);
    setViewState('form');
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