export const LIVE_TV_PLAYLISTS = [
  // TecnoTV
  {
    id: 'tecno-master',
    name: 'TecnoTV Master',
    url: 'https://tecnotv.club/kk8t/listamaster.m3u',
    country: 'Latino / Español',
    defaultCategory: 'General',
  },
  {
    id: 'tecno-deportes',
    name: 'TecnoTV Deportes',
    url: 'https://tecnotv.club/kk8t/listadeportiva.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Deportes',
  },
  {
    id: 'tecno-peliculas',
    name: 'TecnoTV Películas',
    url: 'https://tecnotv.club/kk8t/peliculas.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Películas',
  },
  {
    id: 'tecno-lista2',
    name: 'TecnoTV Lista 2',
    url: 'https://tecnotv.club/kk8t/lista2.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Variados',
  },
  {
    id: 'tecno-lista3',
    name: 'TecnoTV Lista 3',
    url: 'https://tecnotv.club/kk8t/lista3.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Variados',
  },
  {
    id: 'tecno-lista4',
    name: 'TecnoTV Lista 4',
    url: 'https://tecnotv.club/kk8t/lista4.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Variados',
  },
  {
    id: 'tecno-lista5',
    name: 'TecnoTV Lista 5',
    url: 'https://tecnotv.club/kk8t/lista5.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Variados',
  },
  {
    id: 'tecno-lista6',
    name: 'TecnoTV Lista 6',
    url: 'https://tecnotv.club/kk8t/lista6.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Variados',
  },
  {
    id: 'tecno-lista7',
    name: 'TecnoTV Lista 7',
    url: 'https://tecnotv.club/kk8t/lista7.m3u',
    country: 'Latino / Español',
    defaultCategory: 'Variados',
  },

  // IPTV-org por País e Idioma
  {
    id: 'iptv-pr',
    name: 'Puerto Rico',
    url: 'https://iptv-org.github.io/iptv/countries/pr.m3u',
    country: 'Puerto Rico',
    defaultCategory: 'Locales',
  },
  {
    id: 'iptv-us',
    name: 'Estados Unidos',
    url: 'https://iptv-org.github.io/iptv/countries/us.m3u',
    country: 'Estados Unidos',
    defaultCategory: 'General',
  },
  {
    id: 'iptv-spa',
    name: 'Español (Global)',
    url: 'https://iptv-org.github.io/iptv/languages/spa.m3u',
    country: 'Latino / Español',
    defaultCategory: 'General',
  },
];

export function parseM3U(text, playlist) {
  const lines = text.split(/\r?\n/);
  const channels = [];
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      const name = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : 'Canal';
      const rawGroup = groupMatch && groupMatch[1] ? groupMatch[1].trim() : '';

      current = {
        id: `${playlist.id}-${i}`,
        name: name || 'Canal sin nombre',
        logo: logoMatch && logoMatch[1] ? logoMatch[1].trim() : null,
        category: rawGroup || playlist.defaultCategory,
        country: playlist.country,
        source: playlist.name,
        url: '',
      };
    } else if (!line.startsWith('#') && current) {
      current.url = line;
      channels.push(current);
      current = null;
    }
  }

  return channels;
}
