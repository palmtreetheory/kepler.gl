// SPDX-License-Identifier: MIT
// Copyright contributors to the kepler.gl project

import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {ThemeProvider} from 'styled-components';
import {theme} from '@kepler.gl/styles';
import PlanetaryNavigation, {
  PlanetaryMapViewport
} from '../../examples/demo-app/src/components/planetary-navigation';
import {
  getDemoMapStyleProps,
  getPlanetaryPreviewBody,
  getPlanetaryNavigation
} from '../../examples/demo-app/src/utils/planetary-basemaps';

// Exercise the real UI primitives without importing unrelated map rendering,
// export, and native WebGL dependencies from the full components barrel.
jest.mock('@kepler.gl/components', () => {
  const {Button, ButtonGroup} = jest.requireActual(
    '../../src/components/src/common/styled-components'
  );
  return {Button, ButtonGroup};
});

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

describe('planetary navigation', () => {
  const mapStyles = {
    'dark-matter': {id: 'dark-matter'},
    custom: {id: 'custom'},
    'planetary-moon': {id: 'planetary-moon'},
    'planetary-mars': {id: 'planetary-mars'}
  };

  const getOptions = (styleType, previousEarthStyle, availableStyles = mapStyles) =>
    getPlanetaryNavigation({
      styleType,
      mapStyles: availableStyles,
      previousEarthStyle,
      defaultEarthStyle: 'dark-matter'
    });

  test('uses the selected Earth style and restores it when a planet is active', () => {
    expect(getOptions('custom')).toEqual([
      {label: 'Earth', styleId: 'custom', active: true},
      {label: 'Moon', styleId: 'planetary-moon', active: false},
      {label: 'Mars', styleId: 'planetary-mars', active: false}
    ]);
    expect(getOptions('planetary-moon', 'custom')).toEqual([
      {label: 'Earth', styleId: 'custom', active: false},
      {label: 'Moon', styleId: 'planetary-moon', active: true},
      {label: 'Mars', styleId: 'planetary-mars', active: false}
    ]);
  });

  test('falls back to a registered Earth style and excludes unavailable bodies', () => {
    expect(getOptions('planetary-mars', 'removed')[0].styleId).toBe('dark-matter');
    expect(
      getOptions('planetary-mars', 'removed', {
        custom: mapStyles.custom,
        'planetary-mars': mapStyles['planetary-mars']
      })
    ).toEqual([
      {label: 'Earth', styleId: 'custom', active: false},
      {label: 'Mars', styleId: 'planetary-mars', active: true}
    ]);
    expect(getOptions('custom', undefined, {custom: mapStyles.custom})).toEqual([]);
  });

  test('does not offer Earth when the host only registers planetary styles', () => {
    expect(
      getOptions('planetary-moon', 'custom', {
        'planetary-moon': mapStyles['planetary-moon']
      })
    ).toEqual([{label: 'Moon', styleId: 'planetary-moon', active: true}]);
  });

  test('switches celestial styles, reflects external basemap changes, and restores Earth', () => {
    const onStyleChange = jest.fn();
    const view = styleType => (
      <ThemeProvider theme={theme}>
        <PlanetaryNavigation mapStyle={{styleType, mapStyles}} onStyleChange={onStyleChange} />
      </ThemeProvider>
    );
    const {rerender} = render(view('custom'));

    expect(screen.getByRole('button', {name: 'Earth'})).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Moon'}));
    expect(onStyleChange).toHaveBeenLastCalledWith('planetary-moon');
    rerender(view('planetary-moon'));
    expect(screen.getByRole('button', {name: 'Moon'})).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Moon preview');
    fireEvent.click(screen.getByRole('button', {name: 'Mars'}));
    expect(onStyleChange).toHaveBeenLastCalledWith('planetary-mars');
    rerender(view('planetary-mars'));
    expect(screen.getByRole('button', {name: 'Mars'})).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Mars preview');
    fireEvent.click(screen.getByRole('button', {name: 'Earth'}));
    expect(onStyleChange).toHaveBeenLastCalledWith('custom');
    rerender(view('custom'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('hides the Earth distance scale only on a planetary preview', () => {
    const viewport = planetary => (
      <PlanetaryMapViewport $planetaryPreview={planetary}>
        <div className="map-scale">Earth distance scale</div>
        <div>Map content</div>
      </PlanetaryMapViewport>
    );
    const {rerender} = render(viewport(false));
    expect(screen.getByText('Earth distance scale')).toBeVisible();
    rerender(viewport(true));
    expect(screen.getByText('Earth distance scale')).not.toBeVisible();
    expect(screen.getByText('Map content')).toBeVisible();
    rerender(viewport(false));
    expect(screen.getByText('Earth distance scale')).toBeVisible();
  });
});
