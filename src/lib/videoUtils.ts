import { auth } from './firebase';

export function getYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return parts[1];
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id) return id;
    }
  } catch {
    return null;
  }
  return null;
}

export function getVimeoVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    if (host === 'vimeo.com' || host === 'www.vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) return id;
    }
  } catch {
    return null;
  }
  return null;
}

export function getEmbedUrl(url: string): string | null {
  const ytId = getYouTubeVideoId(url);
  if (ytId) {
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0`;
  }
  const vimeoId = getVimeoVideoId(url);
  if (vimeoId) {
    return `https://player.vimeo.com/video/${encodeURIComponent(vimeoId)}`;
  }
  return null;
}

export function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url.trim());
}

export function getVideoThumbnailUrl(videoUrl: string, fallbackThumbnail: string): string {
  const ytId = getYouTubeVideoId(videoUrl);
  if (ytId) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`;
  }
  return fallbackThumbnail;
}

export interface VideoMetaResult {
  title: string;
  authorName: string;
  thumbnailUrl: string;
  provider: string;
}

export async function fetchVideoMetadata(videoUrl: string): Promise<VideoMetaResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in required to fetch video details.');
  }
  const idToken = await user.getIdToken();
  const res = await fetch(`/api/video-meta?url=${encodeURIComponent(videoUrl.trim())}`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not fetch video details.');
  }
  return data as VideoMetaResult;
}
