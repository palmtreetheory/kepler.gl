// SPDX-License-Identifier: MIT
// Copyright contributors to the kepler.gl project

// The OpenPlanetaryMap tiles are already reprojected to XYZ Web Mercator.
// This is a visualization adapter, not a replacement for the Earth-based
// projection, elevation, or measurement systems in kepler.gl.
const PLANETARY_BASEMAPS = [
  {
    id: 'planetary-moon',
    body: 'Moon',
    version: '0-1',
    attributionUrl: 'https://openplanetarymap.org/basemaps/moon/opm-moon-basemap-v0-1/'
  },
  {
    id: 'planetary-mars',
    body: 'Mars',
    version: '0-2',
    attributionUrl: 'https://openplanetarymap.org/basemaps/mars/opm-mars-basemap-v0-2/'
  }
];

const TILE_HOST = 'https://cartocdn-gusc.global.ssl.fastly.net/opmbuilder/api/v1/map/named';
const PREVIEW_MAX_ZOOM = 8;

function createPlanetaryBasemap({id, body, version, attributionUrl}) {
  const tiles = `${TILE_HOST}/opm-${body.toLowerCase()}-basemap-v${version}/all/{z}/{x}/{y}.png`;
  return {
    id,
    label: `${body} (preview)`,
    icon: tiles.replace('{z}/{x}/{y}', '0/0/0'),
    layerGroups: [],
    style: {
      version: 8,
      name: `${body} planetary preview`,
      sources: {
        surface: {
          type: 'raster',
          tiles: [tiles],
          tileSize: 256,
          minzoom: 0,
          maxzoom: PREVIEW_MAX_ZOOM,
          attribution: `<a href="${attributionUrl}">OpenPlanetaryMap</a> | CARTO`
        }
      },
      layers: [
        {id: 'background', type: 'background', paint: {'background-color': '#17191e'}},
        {id: 'planetary-surface', type: 'raster', source: 'surface'}
      ]
    }
  };
}

/**
 * Add planetary previews to the existing map-style selector. An explicit
 * runtime replacement still takes precedence; host-provided styles with
 * matching IDs override our presets.
 */
export function getDemoMapStyleProps(runtime = {}) {
  const configured = Array.isArray(runtime.mapStyles) ? runtime.mapStyles : [];
  const replaceDefault =
    Array.isArray(runtime.mapStyles) && Boolean(runtime.mapStylesReplaceDefault);

  if (replaceDefault) {
    return {mapStyles: configured, mapStylesReplaceDefault: true};
  }

  const configuredIds = new Set(configured.map(style => style?.id));
  const planetary = PLANETARY_BASEMAPS.filter(({id}) => !configuredIds.has(id)).map(
    createPlanetaryBasemap
  );

  return {mapStyles: [...configured, ...planetary], mapStylesReplaceDefault: false};
}

/** Body label for a registered planetary preview, or undefined for Earth styles. */
export function getPlanetaryPreviewBody(styleId) {
  return PLANETARY_BASEMAPS.find(({id}) => id === styleId)?.body;
}

/**
 * Resolve navigation targets from the styles currently registered in KeplerGl.
 * Prefer the last Earth style, then the default, then an available fallback.
 * Never offer a planetary style excluded by a host's runtime configuration.
 */
export function getPlanetaryNavigation({
  styleType,
  mapStyles = {},
  previousEarthStyle,
  defaultEarthStyle
}) {
  const available = Object.keys(mapStyles);
  const isEarthStyle = id => available.includes(id) && !getPlanetaryPreviewBody(id);
  const earthStyle = [styleType, previousEarthStyle, defaultEarthStyle, ...available].find(
    isEarthStyle
  );
  const planetaryOptions = PLANETARY_BASEMAPS.filter(({id}) => available.includes(id)).map(
    ({id, body}) => ({
      label: body,
      styleId: id,
      active: styleType === id
    })
  );

  if (!planetaryOptions.length) return [];

  return [
    ...(earthStyle ? [{label: 'Earth', styleId: earthStyle, active: isEarthStyle(styleType)}] : []),
    ...planetaryOptions
  ];
}
