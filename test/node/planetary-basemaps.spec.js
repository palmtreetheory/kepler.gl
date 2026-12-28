// SPDX-License-Identifier: MIT
// Copyright contributors to the kepler.gl project

import {
  getDemoMapStyleProps,
  getPlanetaryPreviewBody
} from '../../examples/demo-app/src/utils/planetary-basemaps';

describe('planetary basemap previews', () => {
  test('adds two inline raster styles without replacing Earth defaults', () => {
    const {mapStyles, mapStylesReplaceDefault} = getDemoMapStyleProps();
    expect(mapStylesReplaceDefault).toBe(false);
    expect(mapStyles.map(({id}) => id)).toEqual(['planetary-moon', 'planetary-mars']);

    for (const map of mapStyles) {
      const source = map.style.sources.surface;
      expect(map.style.version).toBe(8);
      expect(source).toMatchObject({type: 'raster', tileSize: 256, minzoom: 0, maxzoom: 8});
      expect(source.tiles[0]).toContain('/{z}/{x}/{y}.png');
      expect(source.tiles[0]).toContain(getPlanetaryPreviewBody(map.id).toLowerCase());
      expect(map.icon).toBe(source.tiles[0].replace('{z}/{x}/{y}', '0/0/0'));
      expect(source.attribution).toContain('OpenPlanetaryMap');
      expect(map.style.layers).toContainEqual({
        id: 'planetary-surface',
        type: 'raster',
        source: 'surface'
      });
    }
  });

  test('preserves explicitly configured replacement styles', () => {
    const mapStyles = [{id: 'host-custom'}];
    expect(getDemoMapStyleProps({mapStyles, mapStylesReplaceDefault: true})).toEqual({
      mapStyles,
      mapStylesReplaceDefault: true
    });
    expect(getDemoMapStyleProps({mapStyles: [], mapStylesReplaceDefault: true})).toEqual({
      mapStyles: [],
      mapStylesReplaceDefault: true
    });
  });

  test('appends previews and preserves host overrides without duplicate IDs', () => {
    const mapStyles = [{id: 'host-custom'}, {id: 'planetary-moon', label: 'Custom Moon'}];
    const result = getDemoMapStyleProps({mapStyles});
    expect(result.mapStyles.map(({id}) => id)).toEqual([
      'host-custom',
      'planetary-moon',
      'planetary-mars'
    ]);
    expect(result.mapStyles[1]).toBe(mapStyles[1]);
    expect(mapStyles).toHaveLength(2);
  });

  test('does not mark Earth or missing styles as planetary', () => {
    expect(getPlanetaryPreviewBody('planetary-moon')).toBe('Moon');
    expect(getPlanetaryPreviewBody('planetary-mars')).toBe('Mars');
    expect(getPlanetaryPreviewBody('dark')).toBeUndefined();
    expect(getPlanetaryPreviewBody(undefined)).toBeUndefined();
  });
});
