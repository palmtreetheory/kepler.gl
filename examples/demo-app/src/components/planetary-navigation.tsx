// SPDX-License-Identifier: MIT
// Copyright contributors to the kepler.gl project

import React, {useEffect, useRef} from 'react';
import styled from 'styled-components';
import {Button, ButtonGroup} from '@kepler.gl/components';
import {DEFAULT_BASE_MAP_STYLE} from '@kepler.gl/constants';
import {getPlanetaryNavigation, getPlanetaryPreviewBody} from '../utils/planetary-basemaps';

const Toolbar = styled.nav`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 8px 12px;
  background: ${props => props.theme.sidePanelBg};
  color: ${props => props.theme.textColor};
  border-bottom: 1px solid ${props => props.theme.borderColor};
  font-size: 12px;
`;

const Warning = styled.span`
  flex: 1 1 280px;
  line-height: 1.5;
`;

/** Hide the Earth-distance scale only in planetary previews. */
export const PlanetaryMapViewport = styled.div<{$planetaryPreview: boolean}>`
  width: 100%;
  flex: 1;
  min-height: 0;

  ${props =>
    props.$planetaryPreview &&
    `
      .map-scale {
        display: none;
      }
    `}
`;

type PlanetaryNavigationProps = {
  mapStyle?: {
    styleType?: string;
    mapStyles?: Record<string, unknown>;
  };
  onStyleChange: (styleId: string) => void;
};

export default function PlanetaryNavigation({mapStyle, onStyleChange}: PlanetaryNavigationProps) {
  const {styleType, mapStyles} = mapStyle || {};
  const previousEarthStyle = useRef<string | undefined>(undefined);
  const body = getPlanetaryPreviewBody(styleType);

  useEffect(() => {
    if (styleType && !body && mapStyles?.[styleType]) {
      previousEarthStyle.current = styleType;
    }
  }, [styleType, body, mapStyles]);

  const options = getPlanetaryNavigation({
    styleType,
    mapStyles,
    previousEarthStyle: previousEarthStyle.current,
    defaultEarthStyle: DEFAULT_BASE_MAP_STYLE
  });

  if (!options.length) return null;

  return (
    <Toolbar aria-label="Planetary Explorer">
      <strong>Planetary Explorer</strong>
      <ButtonGroup role="group" aria-label="Select celestial body">
        {options.map(({styleId, label, active}) => (
          <Button
            key={label}
            type="button"
            small
            secondary={!active}
            aria-pressed={active}
            onClick={() => {
              if (!active) onStyleChange(styleId);
            }}
          >
            {label}
          </Button>
        ))}
      </ButtonGroup>
      {body && (
        <Warning role="status">
          {body} preview: imagery only. Existing datasets are not converted; Earth-based
          measurements and terrain are not valid here.
        </Warning>
      )}
    </Toolbar>
  );
}
