import { apiFetch } from './api';

export function sanitizeAudioFilename(title: string, fallback = 'reelsuno-voice'): string {
  const cleaned = (title || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadDataUrlAsWav(dataUrl: string, title: string): void {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'audio/wav' });
  triggerBlobDownload(blob, `${sanitizeAudioFilename(title)}.wav`);
}

export async function downloadDataUrlAsMp3(
  dataUrl: string,
  title: string,
  speed = 1
): Promise<{ format: 'mp3'; sizeBytes: number }> {
  const res = await apiFetch('/api/audio/convert-mp3', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64: dataUrl,
      speed,
    }),
  });

  if (!res.ok) {
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `MP3 conversion failed (HTTP ${res.status}).`);
    }
    throw new Error(
      `MP3 converter endpoint is unavailable (HTTP ${res.status}). Use WAV download for lossless audio.`
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('audio/mpeg') && !contentType.includes('audio/mp3')) {
    throw new Error(
      'Server did not return a valid MP3 stream. Use WAV download or deploy the server backend.'
    );
  }

  const mp3Blob = await res.blob();
  if (mp3Blob.size < 256) {
    throw new Error('Converted MP3 file was empty.');
  }
  triggerBlobDownload(mp3Blob, `${sanitizeAudioFilename(title)}.mp3`);
  return { format: 'mp3', sizeBytes: mp3Blob.size };
}
