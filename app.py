import os
import re
import json
from flask import Flask, request, jsonify, send_file
import yt_dlp
import asyncio
from urllib.parse import urlparse

app = Flask(__name__)

DOWNLOAD_FOLDER = 'downloads'
os.makedirs(DOWNLOAD_FOLDER, exist_ok=True)

YOUTUBE_REGEX = re.compile(
    r'(youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([^\s&]+)'
)


def extract_video_id(url):
    match = YOUTUBE_REGEX.search(url)
    if match:
        return match.group(2)
    return None


def is_valid_youtube_url(url):
    return YOUTUBE_REGEX.search(url) is not None


def get_format_label(itag, format_id):
    labels = {
        137: '4K Video (2160p)',
        136: '1440p Video (2K)',
        135: '1080p Video (FHD)',
        134: '720p Video (HD)',
        133: '480p Video',
        132: '360p Video',
        131: '240p Video',
        130: '144p Video',
        22: '1080p Video (MP4) - with Audio',
        18: '720p Video (MP4) - with Audio',
        137: '4K Video (MP4)',
        136: '1440p Video (MP4)',
        135: '1080p Video (MP4)',
        134: '720p Video (MP4)',
        248: '1080p WebM Video',
        247: '720p WebM Video',
        246: '480p WebM Video',
        245: '360p WebM Video',
        244: '240p WebM Video',
        243: '144p WebM Video',
        251: 'Audio (Opus)',
        250: 'Audio (Opus - 72kbps)',
        171: 'Audio (AAC)',
        140: 'Audio (M4A)',
    }
    return labels.get(itag, f'Format {format_id}')


def get_video_formats(video_id):
    with yt_dlp.YoutubeDL({'quiet': True, 'no_warnings': True}) as ydl:
        try:
            info = ydl.extract_info(f'https://www.youtube.com/watch?v={video_id}', download=False)

            formats = []
            processed = set()

            video_formats = [f for f in info.get('formats', []) if f.get('vcodec') != 'none' and f.get('acodec') != 'none']
            audio_formats = [f for f in info.get('formats', []) if f.get('vcodec') == 'none' and f.get('acodec') != 'none']
            video_only_formats = [f for f in info.get('formats', []) if f.get('vcodec') != 'none' and f.get('acodec') == 'none']

            for fmt in video_formats:
                if fmt.get('format_id') not in processed:
                    quality = {
                        'resolution': fmt.get('resolution') or f'{fmt.get("height", 0)}p',
                        'format_id': fmt.get('format_id'),
                        'itag': fmt.get('itag'),
                        'extension': fmt.get('ext'),
                        'fps': fmt.get('fps'),
                        'filesize': fmt.get('filesize'),
                        'vcodec': fmt.get('vcodec'),
                        'acodec': fmt.get('acodec'),
                    }

                    label = get_format_label(fmt.get('itag'), fmt.get('format_id'))
                    if 'Audio' in label:
                        quality['is_audio'] = True
                    else:
                        quality['is_audio'] = False

                    formats.append(quality)
                    processed.add(fmt.get('format_id'))

            formats.sort(key=lambda x: x.get('resolution', ''), reverse=True)

            return formats
        except Exception as e:
            print(f'Error getting formats: {e}')
            return []


def get_video_info(url):
    video_id = extract_video_id(url)
    if not video_id:
        return None

    with yt_dlp.YoutubeDL({'quiet': True, 'no_warnings': True}) as ydl:
        try:
            info = ydl.extract_info(url, download=False)

            formats = get_video_formats(video_id)

            return {
                'id': video_id,
                'title': info.get('title', 'Unknown'),
                'author': info.get('uploader', 'Unknown'),
                'thumbnail': info.get('thumbnail'),
                'duration': info.get('duration'),
                'view_count': info.get('view_count'),
                'formats': formats,
                'qualities': formats
            }
        except Exception as e:
            print(f'Error getting video info: {e}')
            return None


@app.route('/')
def index():
    return app.send_static_file('index.html')


@app.route('/style.css')
def style():
    return app.send_static_file('style.css')


@app.route('/script.js')
def script():
    return app.send_static_file('script.js')


@app.route('/favicon.ico')
def favicon():
    return app.send_static_file('favicon.ico')


@app.route('/api/video-info', methods=['POST'])
def video_info():
    data = request.get_json()
    url = data.get('url')

    if not url:
        return jsonify({'error': 'No URL provided'}), 400

    if not is_valid_youtube_url(url):
        return jsonify({'error': 'Invalid YouTube URL'}), 400

    info = get_video_info(url)
    if not info:
        return jsonify({'error': 'Could not retrieve video information'}), 400

    info['qualities'] = info['formats']
    del info['formats']

    return jsonify(info)


@app.route('/api/download', methods=['POST'])
def download():
    data = request.get_json()
    video_id = data.get('videoId')
    itag = data.get('itag')
    format_ext = data.get('format')

    if not video_id:
        return jsonify({'error': 'No video ID provided'}), 400

    filename = f'{video_id}.{format_ext}'
    filepath = os.path.join(DOWNLOAD_FOLDER, filename)

    ydl_opts = {
        'format': f'{itag}',
        'outtmpl': filepath,
        'quiet': True,
        'no_warnings': True,
        'extractaudio': False,
        'merge_output_format': format_ext
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([f'https://www.youtube.com/watch?v={video_id}'])

        download_url = f'/downloads/{filename}'
        return jsonify({
            'success': True,
            'downloadUrl': download_url,
            'filename': filename
        })
    except Exception as e:
        print(f'Error downloading video: {e}')
        return jsonify({'error': f'Download failed: {str(e)}'}), 500


@app.route('/downloads/<path:filename>')
def download_file(filename):
    filepath = os.path.join(DOWNLOAD_FOLDER, filename)
    if os.path.exists(filepath):
        return send_file(filepath, as_attachment=True)
    return jsonify({'error': 'File not found'}), 404


if __name__ == '__main__':
    app.config['STATIC_FOLDER'] = '.'
    app.send_static_file = lambda x: send_file(os.path.join('.', x))
    app.run(host='0.0.0.0', port=5000, debug=True)