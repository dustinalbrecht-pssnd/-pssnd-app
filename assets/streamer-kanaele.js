export const STREAMER_CHANNELS = [
  { key: 'twitch', label: 'Twitch', placeholder: 'https://twitch.tv/…', hosts: ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'] },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/…', hosts: ['instagram.com', 'www.instagram.com'] },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@…', hosts: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'] },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@…', hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'] },
];

export const STREAMER_BIO_LIMIT = 220;

export function streamerChannelUrl(channel, value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      channel.hosts.includes(url.hostname) && url.href.length <= 220 ? url.href : '';
  } catch {
    return '';
  }
}
