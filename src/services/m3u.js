export function parseM3uPlaylist(m3uText, sourceName = 'M3U') {
  if (typeof m3uText !== 'string' || !m3uText.includes('#EXTINF')) return [];
  const lines = m3uText.split(/\r?\n/);
  const channels = [];
  let pendingMeta = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      const title = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Canal en Vivo';
      pendingMeta = {
        title,
        group: groupMatch ? groupMatch[1].trim() : 'TV en Vivo',
        poster: logoMatch && /^https?:\/\//i.test(logoMatch[1]) ? logoMatch[1].trim() : null,
      };
    } else if (!line.startsWith('#') && pendingMeta && /^https?:\/\//i.test(line)) {
      const haystack = `${pendingMeta.title} ${pendingMeta.group}`.toLowerCase();
      const isOfflineTag = /not 24\/7|offline|geo-blocked/i.test(pendingMeta.title);
      const isPR = /\b(puerto rico|pr|wapa|telemundo pr|wipr|teleonce)\b/.test(haystack);
      const isLatin =
        /\b(latino|latam|mexico|colombia|argentina|chile|peru|español|espanol|spanish|dominicana)\b/.test(
          haystack
        );

      channels.push({
        id: `m3u-${sourceName}-${channels.length}-${pendingMeta.title.slice(0, 14)}`,
        rawId: `m3u-${channels.length}`,
        stremType: 'tv',
        sourceAddonId: 'm3u-live',
        priority: isOfflineTag ? 9 : isPR ? 0 : isLatin ? 1 : 2,
        sourceName: isPR ? 'PR • M3U' : isLatin ? 'Latino • M3U' : sourceName,
        title: pendingMeta.title,
        year: 'LIVE',
        type: 'TV en Vivo',
        rating: isPR ? 'PR' : isLatin ? 'LAT' : 'HD',
        duration: 'Directo',
        genre: pendingMeta.group || (isPR ? 'Puerto Rico' : 'Latino'),
        color: isPR ? '#172554' : '#0f172a',
        accent: isPR ? '#38bdf8' : '#a855f7',
        poster: pendingMeta.poster,
        backdrop: pendingMeta.poster,
        description: `Senal en vivo desde ${sourceName} (${pendingMeta.group}).`,
        streams: [
          {
            id: `m3u-s-${channels.length}`,
            addonId: 'm3u-live',
            label: `${pendingMeta.title} • HLS/M3U`,
            size: 'LIVE',
            speed: 'Directo',
            url: line,
            isDirectHttp: true,
            isBridge: false,
            isP2P: false,
          },
        ],
      });
      pendingMeta = null;
    }
  }

  channels.sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2));
  return channels.slice(0, 200);
}

export async function fetchM3uChannels(playlist) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const res = await fetch(playlist.url, { signal: controller.signal });
    if (!res.ok) return [];
    const text = await res.text();
    return parseM3uPlaylist(text, playlist.name);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
