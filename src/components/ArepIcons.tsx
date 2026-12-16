import React from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

export type ArepIconName =
  | 'home' | 'wallet' | 'activity' | 'profile'
  | 'plus' | 'transfer' | 'sms' | 'ask'
  | 'bell' | 'settings' | 'search' | 'close' | 'back' | 'forward' | 'chevronRight' | 'chevronDown' | 'chevronUp' | 'arrowUp'
  | 'edit' | 'trash' | 'clock' | 'spark' | 'shield' | 'award' | 'lock' | 'check' | 'sliders' | 'share'
  | 'bank' | 'phone' | 'cash' | 'savings' | 'card' | 'users' | 'doc' | 'cpu'
  | 'coffee' | 'ride' | 'bag' | 'bolt' | 'tag' | 'repeat' | 'signal' | 'heart' | 'book' | 'film' | 'scissors' | 'gift' | 'layers' | 'code';

export interface ArepIconProps {
  name: ArepIconName;
  size?: number;
  color?: string;
  active?: boolean;
}

/**
 * Bespoke sculpted geometric duotone icon system for eggy.
 * 24x24 optical grid, rounded organic silhouettes, 18%-opacity tinted duotone depth,
 * and solid+cutout active states built with native evenodd paths (works on light & dark surfaces).
 */
export const ArepIcon: React.FC<ArepIconProps> = ({
  name,
  size = 22,
  color = '#0E1111',
  active = false,
}) => {
  const sw = 1.85;
  const duo = active ? 0.28 : 0.17;

  const renderGlyph = (): React.ReactNode => {
    switch (name) {
      /* ── Primary Navigation (4) ─────────────────────────────────────── */
      case 'home':
        if (active) {
          return (
            <G>
              {/* Soft outer architectural ridge halo */}
              <Path
                d="M3.2 10.6 C3.2 9.4 3.8 8.3 4.8 7.6 L10.5 3.4 C11.4 2.7 12.6 2.7 13.5 3.4 L19.2 7.6 C20.2 8.3 20.8 9.4 20.8 10.6"
                fill="none"
                stroke={color}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeOpacity={0.34}
              />
              {/* Solid sculpted sanctuary with true transparent pill doorway cutout */}
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M4.3 10.9 C4.3 9.9 4.8 9.0 5.6 8.4 L10.7 4.6 C11.5 4.0 12.5 4.0 13.3 4.6 L18.4 8.4 C19.2 9.0 19.7 9.9 19.7 10.9 V17.9 C19.7 19.5 18.4 20.8 16.8 20.8 H7.2 C5.6 20.8 4.3 19.5 4.3 17.9 Z M10.1 15.6 C10.1 14.5 11.0 13.7 12.0 13.7 C13.0 13.7 13.9 14.5 13.9 15.6 V17.4 C13.9 18.4 13.0 19.2 12.0 19.2 C11.0 19.2 10.1 18.4 10.1 17.4 Z"
                fill={color}
              />
            </G>
          );
        }
        return (
          <G>
            <Path
              d="M4.6 10.9 C4.6 10.0 5.1 9.1 5.8 8.6 L10.8 4.9 C11.5 4.4 12.5 4.4 13.2 4.9 L18.2 8.6 C18.9 9.1 19.4 10.0 19.4 10.9 V17.6 C19.4 19.0 18.2 20.2 16.8 20.2 H7.2 C5.8 20.2 4.6 19.0 4.6 17.6 Z"
              fill={color}
              fillOpacity={duo}
            />
            <Path
              d="M4.6 10.9 C4.6 10.0 5.1 9.1 5.8 8.6 L10.8 4.9 C11.5 4.4 12.5 4.4 13.2 4.9 L18.2 8.6 C18.9 9.1 19.4 10.0 19.4 10.9 V17.6 C19.4 19.0 18.2 20.2 16.8 20.2 H7.2 C5.8 20.2 4.6 19.0 4.6 17.6 V13.8"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M9.9 20.2 V15.6 C9.9 14.5 10.8 13.6 12.0 13.6 C13.2 13.6 14.1 14.5 14.1 15.6 V20.2"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
            />
          </G>
        );

      case 'wallet':
        if (active) {
          return (
            <G>
              {/* Layered peeking top card */}
              <Path
                d="M6.4 7.4 V6.0 C6.4 4.7 7.6 3.7 8.9 3.9 L17.3 5.2 C18.4 5.4 19.2 6.3 19.2 7.4 Z"
                fill={color}
                fillOpacity={0.34}
              />
              {/* Solid sculpted wallet with true transparent clasp pocket cutout */}
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M6.4 7.0 H17.6 C19.5 7.0 21.0 8.5 21.0 10.4 V17.2 C21.0 19.1 19.5 20.6 17.6 20.6 H6.4 C4.5 20.6 3.0 19.1 3.0 17.2 V10.4 C3.0 8.5 4.5 7.0 6.4 7.0 Z M15.3 11.4 H19.2 C19.5 11.4 19.7 11.6 19.7 11.9 V15.7 C19.7 16.0 19.5 16.2 19.2 16.2 H15.3 C14.0 16.2 12.9 15.1 12.9 13.8 C12.9 12.5 14.0 11.4 15.3 11.4 Z"
                fill={color}
              />
              <Circle cx={15.5} cy={13.8} r={1.25} fill={color} />
            </G>
          );
        }
        return (
          <G>
            <Path
              d="M6.6 7.4 V6.1 C6.6 4.9 7.7 4.0 8.9 4.2 L17.0 5.4 C18.0 5.6 18.8 6.4 18.8 7.4"
              fill={color}
              fillOpacity={0.14}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Rect
              x={3.4}
              y={7.4}
              width={17.2}
              height={12.8}
              rx={3.5}
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
            />
            <Path
              d="M20.6 11.6 H15.4 C14.1 11.6 13.1 12.6 13.1 13.8 C13.1 15.0 14.1 16.0 15.4 16.0 H20.6"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx={15.6} cy={13.8} r={1.05} fill={color} />
          </G>
        );

      case 'activity':
        if (active) {
          return (
            <G>
              {/* Solid sculpted squircle with 3 true transparent rhythmic bar cutouts */}
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M8.6 3.4 H15.4 C18.3 3.4 20.6 5.7 20.6 8.6 V15.4 C20.6 18.3 18.3 20.6 15.4 20.6 H8.6 C5.7 20.6 3.4 18.3 3.4 15.4 V8.6 C3.4 5.7 5.7 3.4 8.6 3.4 Z M8.2 12.4 C7.5 12.4 7.0 12.9 7.0 13.6 V16.2 C7.0 16.9 7.5 17.4 8.2 17.4 C8.9 17.4 9.4 16.9 9.4 16.2 V13.6 C9.4 12.9 8.9 12.4 8.2 12.4 Z M12.0 7.4 C11.3 7.4 10.8 7.9 10.8 8.6 V16.2 C10.8 16.9 11.3 17.4 12.0 17.4 C12.7 17.4 13.2 16.9 13.2 16.2 V8.6 C13.2 7.9 12.7 7.4 12.0 7.4 Z M15.8 10.2 C15.1 10.2 14.6 10.7 14.6 11.4 V16.2 C14.6 16.9 15.1 17.4 15.8 17.4 C16.5 17.4 17.0 16.9 17.0 16.2 V11.4 C17.0 10.7 16.5 10.2 15.8 10.2 Z"
                fill={color}
              />
            </G>
          );
        }
        return (
          <G>
            <Rect
              x={3.6}
              y={3.6}
              width={16.8}
              height={16.8}
              rx={5}
              fill={color}
              fillOpacity={duo}
            />
            <Path
              d="M3.6 9.8 V8.6 C3.6 5.8 5.8 3.6 8.6 3.6 H15.4 C18.2 3.6 20.4 5.8 20.4 8.6 V15.4 C20.4 18.2 18.2 20.4 15.4 20.4 H8.6 C5.8 20.4 3.6 18.2 3.6 15.4 V13.4"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
            />
            <Line x1={8.3} y1={16.5} x2={8.3} y2={13.0} stroke={color} strokeWidth={2.05} strokeLinecap="round" />
            <Line x1={12.0} y1={16.5} x2={12.0} y2={8.2} stroke={color} strokeWidth={2.05} strokeLinecap="round" />
            <Line x1={15.7} y1={16.5} x2={15.7} y2={11.0} stroke={color} strokeWidth={2.05} strokeLinecap="round" />
          </G>
        );

      case 'profile':
        if (active) {
          return (
            <G>
              <Circle cx={12} cy={8.1} r={4.2} fill={color} />
              <Path
                d="M4.6 18.6 C4.6 15.2 7.8 13.4 12.0 13.4 C16.2 13.4 19.4 15.2 19.4 18.6 C19.4 19.7 18.5 20.5 17.4 20.5 H6.6 C5.5 20.5 4.6 19.7 4.6 18.6 Z"
                fill={color}
                fillOpacity={0.34}
              />
              <Path
                d="M5.6 18.7 C5.6 15.9 8.4 14.3 12.0 14.3 C15.6 14.3 18.4 15.9 18.4 18.7 C18.4 19.6 17.6 20.3 16.7 20.3 H7.3 C6.4 20.3 5.6 19.6 5.6 18.7 Z"
                fill={color}
              />
            </G>
          );
        }
        return (
          <G>
            <Circle cx={12} cy={8.2} r={3.8} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Path
              d="M5.0 18.6 C5.0 15.6 8.0 13.9 12.0 13.9 C16.0 13.9 19.0 15.6 19.0 18.6 C19.0 19.5 18.2 20.2 17.3 20.2 H6.7 C5.8 20.2 5.0 19.5 5.0 18.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        );

      /* ── Quick Actions (4) ──────────────────────────────────────────── */
      case 'plus':
        return (
          <G>
            <Circle cx={12} cy={12} r={4.6} fill={color} fillOpacity={active ? 0.28 : 0.16} />
            <Line x1={12} y1={5.2} x2={12} y2={18.8} stroke={color} strokeWidth={2.15} strokeLinecap="round" />
            <Line x1={5.2} y1={12} x2={18.8} y2={12} stroke={color} strokeWidth={2.15} strokeLinecap="round" />
          </G>
        );

      case 'transfer':
        return (
          <G>
            <Rect x={6.4} y={8.3} width={11.2} height={7.4} rx={3.7} fill={color} fillOpacity={active ? 0.26 : 0.14} />
            <Path
              d="M5.2 8.4 H18.6 M15.0 5.0 L18.8 8.4 L15.0 11.8"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M18.8 15.6 H5.4 M9.0 12.2 L5.2 15.6 L9.0 19.0"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        );

      case 'sms':
        if (active) {
          return (
            <G>
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M7.0 4.0 H17.0 C19.2 4.0 21.0 5.8 21.0 8.0 V14.2 C21.0 16.4 19.2 18.2 17.0 18.2 H9.6 L5.6 20.7 C4.8 21.2 3.8 20.6 3.8 19.6 V8.0 C3.8 5.8 5.2 4.0 7.0 4.0 Z M8.2 8.6 C7.6 8.6 7.2 9.0 7.2 9.6 C7.2 10.2 7.6 10.6 8.2 10.6 H15.8 C16.4 10.6 16.8 10.2 16.8 9.6 C16.8 9.0 16.4 8.6 15.8 8.6 Z M8.2 12.4 C7.6 12.4 7.2 12.8 7.2 13.4 C7.2 14.0 7.6 14.4 8.2 14.4 H13.0 C13.6 14.4 14.0 14.0 14.0 13.4 C14.0 12.8 13.6 12.4 13.0 12.4 Z"
                fill={color}
              />
            </G>
          );
        }
        return (
          <G>
            <Path
              d="M7.2 4.4 H16.8 C18.9 4.4 20.6 6.1 20.6 8.2 V14.0 C20.6 16.1 18.9 17.8 16.8 17.8 H9.4 L5.4 20.2 C4.6 20.7 3.8 20.1 3.8 19.2 V8.2 C3.8 6.1 5.3 4.4 7.2 4.4 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line x1={8.2} y1={9.6} x2={15.8} y2={9.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={8.2} y1={13.2} x2={12.8} y2={13.2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Circle cx={15.5} cy={13.2} r={0.95} fill={color} />
          </G>
        );

      case 'ask':
        if (active) {
          return (
            <G>
              {/* Clean minimalist chat bubble with two subtle message line cutouts (zero AI sparkle) */}
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M7.2 4.0 H16.8 C19.1 4.0 21.0 5.9 21.0 8.2 V13.8 C21.0 16.1 19.1 18.0 16.8 18.0 H10.0 L5.4 20.6 C4.6 21.0 3.6 20.4 3.6 19.5 V8.2 C3.6 5.9 5.2 4.0 7.2 4.0 Z M8.2 8.7 C7.6 8.7 7.2 9.1 7.2 9.7 C7.2 10.3 7.6 10.7 8.2 10.7 H15.8 C16.4 10.7 16.8 10.3 16.8 9.7 C16.8 9.1 16.4 8.7 15.8 8.7 Z M8.2 12.5 C7.6 12.5 7.2 12.9 7.2 13.5 C7.2 14.1 7.6 14.5 8.2 14.5 H13.4 C14.0 14.5 14.4 14.1 14.4 13.5 C14.4 12.9 14.0 12.5 13.4 12.5 Z"
                fill={color}
              />
            </G>
          );
        }
        return (
          <G>
            {/* Clean minimalist speech bubble with two crisp horizontal message lines */}
            <Path
              d="M7.2 4.4 H16.8 C18.9 4.4 20.6 6.1 20.6 8.2 V13.8 C20.6 15.9 18.9 17.6 16.8 17.6 H9.8 L5.4 20.2 C4.6 20.6 3.8 20.0 3.8 19.1 V8.2 C3.8 6.1 5.3 4.4 7.2 4.4 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line x1={8.2} y1={9.6} x2={15.8} y2={9.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={8.2} y1={13.2} x2={13.2} y2={13.2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      /* ── UI & Navigation (9) ────────────────────────────────────────── */
      case 'bell':
        return (
          <G>
            <Path
              d="M6.2 15.2 V10.6 C6.2 7.4 8.8 4.8 12.0 4.8 C15.2 4.8 17.8 7.4 17.8 10.6 V15.2 L19.4 17.1 H4.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d="M10.0 19.7 C10.5 20.5 11.2 20.9 12.0 20.9 C12.8 20.9 13.5 20.5 14.0 19.7" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={12} y1={3.3} x2={12} y2={4.7} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      case 'settings':
        return (
          <G>
            {/* Sculpted rounded hex-nut silhouette */}
            <Path
              d="M10.4 3.7 C11.4 3.1 12.6 3.1 13.6 3.7 L18.5 6.5 C19.5 7.1 20.1 8.1 20.1 9.3 V14.7 C20.1 15.9 19.5 16.9 18.5 17.5 L13.6 20.3 C12.6 20.9 11.4 20.9 10.4 20.3 L5.5 17.5 C4.5 16.9 3.9 15.9 3.9 14.7 V9.3 C3.9 8.1 4.5 7.1 5.5 6.5 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Circle cx={12} cy={12} r={3.1} fill="none" stroke={color} strokeWidth={sw} />
          </G>
        );

      case 'search':
        return (
          <G>
            <Circle cx={10.8} cy={10.8} r={6.6} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Path d="M8.3 8.4 C9.0 7.6 10.0 7.2 11.0 7.2" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.55} />
            <Line x1={16.0} y1={16.0} x2={20.2} y2={20.2} stroke={color} strokeWidth={2.05} strokeLinecap="round" />
          </G>
        );

      case 'close':
        return (
          <G>
            <Line x1={6.5} y1={6.5} x2={17.5} y2={17.5} stroke={color} strokeWidth={2.0} strokeLinecap="round" />
            <Line x1={17.5} y1={6.5} x2={6.5} y2={17.5} stroke={color} strokeWidth={2.0} strokeLinecap="round" />
          </G>
        );

      case 'back':
        return (
          <G>
            <Line x1={19.0} y1={12} x2={5.8} y2={12} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M11.2 6.6 L5.6 12.0 L11.2 17.4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      case 'forward':
        return (
          <G>
            <Line x1={5.0} y1={12} x2={18.2} y2={12} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M12.8 6.6 L18.4 12.0 L12.8 17.4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      case 'chevronRight':
        return (
          <Path d="M9.4 6.4 L15.0 12.0 L9.4 17.6" fill="none" stroke={color} strokeWidth={2.0} strokeLinecap="round" strokeLinejoin="round" />
        );

      case 'chevronDown':
        return (
          <Path d="M6.4 9.4 L12.0 15.0 L17.6 9.4" fill="none" stroke={color} strokeWidth={2.0} strokeLinecap="round" strokeLinejoin="round" />
        );

      case 'chevronUp':
        return (
          <Path d="M6.4 14.6 L12.0 9.0 L17.6 14.6" fill="none" stroke={color} strokeWidth={2.0} strokeLinecap="round" strokeLinejoin="round" />
        );

      case 'arrowUp':
        return (
          <G>
            <Line x1={12} y1={18.6} x2={12} y2={5.8} stroke={color} strokeWidth={2.1} strokeLinecap="round" />
            <Path d="M6.8 11.0 L12.0 5.6 L17.2 11.0" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      /* ── Actions & Status (9) ───────────────────────────────────────── */
      case 'edit':
        return (
          <G>
            <Path
              d="M14.4 5.2 L18.8 9.6 L9.6 18.8 L4.6 19.6 L5.4 14.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line x1={12.5} y1={7.1} x2={16.9} y2={11.5} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={13.5} y1={19.6} x2={19.8} y2={19.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      case 'trash':
        return (
          <G>
            <Path d="M4.6 7.0 H19.4" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M9.4 7.0 V5.2 C9.4 4.3 10.1 3.6 11.0 3.6 H13.0 C13.9 3.6 14.6 4.3 14.6 5.2 V7.0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path
              d="M6.6 7.0 L7.4 18.0 C7.5 19.3 8.5 20.2 9.8 20.2 H14.2 C15.5 20.2 16.5 19.3 16.6 18.0 L17.4 7.0 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Line x1={10.2} y1={11.0} x2={10.5} y2={16.4} stroke={color} strokeWidth={1.65} strokeLinecap="round" />
            <Line x1={13.8} y1={11.0} x2={13.5} y2={16.4} stroke={color} strokeWidth={1.65} strokeLinecap="round" />
          </G>
        );

      case 'clock':
        return (
          <G>
            <Circle cx={12} cy={12} r={8.4} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Path d="M12 12 V7.4 M12 12 L15.4 14.0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={12} cy={12} r={1.1} fill={color} />
          </G>
        );

      case 'spark':
        return (
          <G>
            {/* Clean minimalist pulse-trend mark (replaces legacy AI sparkle) */}
            <Circle cx={12} cy={12} r={8.2} fill={color} fillOpacity={active ? 0.24 : duo} stroke={color} strokeWidth={sw} />
            <Path
              d="M7.6 13.8 L10.6 10.8 L12.9 13.1 L16.5 9.2"
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        );

      case 'shield':
        return (
          <G>
            <Path
              d="M12.0 3.4 L19.2 6.2 V11.8 C19.2 16.4 16.1 19.5 12.0 20.9 C7.9 19.5 4.8 16.4 4.8 11.8 V6.2 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Path d="M9.0 12.2 L11.1 14.3 L15.2 10.0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      case 'award':
        return (
          <G>
            <Path d="M8.8 14.4 L7.4 20.8 L12.0 18.6 L16.6 20.8 L15.2 14.4" fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={12} cy={9.6} r={5.8} fill={color} fillOpacity={active ? 0.34 : duo} stroke={color} strokeWidth={sw} />
            <Circle cx={12} cy={9.6} r={2.0} fill={color} />
          </G>
        );

      case 'lock':
        return (
          <G>
            <Path d="M8.2 10.4 V7.8 C8.2 5.7 9.9 4.0 12.0 4.0 C14.1 4.0 15.8 5.7 15.8 7.8 V10.4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Rect x={5.2} y={10.4} width={13.6} height={9.8} rx={3.0} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Circle cx={12} cy={14.6} r={1.25} fill={color} />
            <Line x1={12} y1={15.6} x2={12} y2={17.3} stroke={color} strokeWidth={1.7} strokeLinecap="round" />
          </G>
        );

      case 'check':
        return (
          <G>
            {active && <Circle cx={12} cy={12} r={8.6} fill={color} fillOpacity={0.18} />}
            <Path d="M5.4 12.6 L9.8 17.0 L18.8 7.6" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      case 'sliders':
        return (
          <G>
            <Line x1={4.2} y1={7.0} x2={19.8} y2={7.0} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={4.2} y1={12.0} x2={19.8} y2={12.0} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={4.2} y1={17.0} x2={19.8} y2={17.0} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Circle cx={9.0} cy={7.0} r={2.3} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={sw} />
            <Circle cx={15.4} cy={12.0} r={2.3} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={sw} />
            <Circle cx={10.2} cy={17.0} r={2.3} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={sw} />
          </G>
        );

      case 'share':
        return (
          <G>
            <Path
              d="M4.8 13.6 V17.2 C4.8 18.8 6.1 20.0 7.6 20.0 H16.4 C17.9 20.0 19.2 18.8 19.2 17.2 V13.6"
              fill={color}
              fillOpacity={0.12}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line x1={12} y1={14.6} x2={12} y2={4.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M8.2 8.2 L12.0 4.4 L15.8 8.2" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      /* ── Fintech & Domain (6) ───────────────────────────────────────── */
      case 'bank':
        return (
          <G>
            <Path d="M3.8 9.2 L12.0 4.2 L20.2 9.2 Z" fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} strokeLinejoin="round" />
            <Line x1={6.6} y1={12.2} x2={6.6} y2={17.4} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={12.0} y1={12.2} x2={12.0} y2={17.4} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={17.4} y1={12.2} x2={17.4} y2={17.4} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={3.8} y1={19.8} x2={20.2} y2={19.8} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      case 'phone':
        return (
          <G>
            <Rect x={6.5} y={3.0} width={11.0} height={18.0} rx={2.8} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Line x1={10.2} y1={6.0} x2={13.8} y2={6.0} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
            <Circle cx={12} cy={17.8} r={1.0} fill={color} />
          </G>
        );

      case 'cash':
        return (
          <G>
            <Rect x={3.2} y={6.2} width={17.6} height={11.6} rx={2.8} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Circle cx={12} cy={12} r={2.7} fill="none" stroke={color} strokeWidth={sw} />
            <Circle cx={6.4} cy={12} r={0.9} fill={color} />
            <Circle cx={17.6} cy={12} r={0.9} fill={color} />
          </G>
        );

      case 'savings':
        return (
          <G>
            <Path
              d="M12.0 3.6 C15.2 3.6 18.0 5.4 19.2 8.2 H20.4 C20.8 8.2 21.0 8.5 21.0 8.9 V12.4 C21.0 12.8 20.8 13.1 20.4 13.1 H19.0 C18.3 15.2 17.0 16.8 15.2 17.8 V19.6 C15.2 20.0 14.9 20.4 14.4 20.4 H12.8 C12.4 20.4 12.1 20.1 12.0 19.7 L11.8 18.6 H9.2 L9.0 19.7 C8.9 20.1 8.6 20.4 8.2 20.4 H6.6 C6.1 20.4 5.8 20.0 5.8 19.6 V16.8 C4.4 15.4 3.6 13.5 3.6 11.4 C3.6 7.0 7.4 3.6 12.0 3.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Line x1={9.4} y1={7.8} x2={13.6} y2={7.8} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Circle cx={15.8} cy={10.4} r={1.0} fill={color} />
          </G>
        );

      case 'card':
        return (
          <G>
            <Rect x={3.2} y={5.6} width={17.6} height={12.8} rx={2.8} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Line x1={3.4} y1={10.0} x2={20.6} y2={10.0} stroke={color} strokeWidth={sw} />
            <Line x1={6.6} y1={14.6} x2={10.6} y2={14.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Circle cx={16.6} cy={14.6} r={1.2} fill={color} />
          </G>
        );

      case 'users':
        return (
          <G>
            <Circle cx={9.4} cy={8.4} r={3.2} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Path
              d="M3.6 18.8 C3.6 15.9 6.0 14.3 9.4 14.3 C12.8 14.3 15.2 15.9 15.2 18.8"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
            />
            <Circle cx={16.2} cy={9.4} r={2.4} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={1.65} />
            <Path
              d="M16.4 14.6 C18.8 14.9 20.4 16.2 20.4 18.6"
              fill="none"
              stroke={color}
              strokeWidth={1.65}
              strokeLinecap="round"
            />
          </G>
        );

      case 'doc':
        return (
          <G>
            <Path
              d="M6.8 3.6 H13.8 L18.4 8.2 V17.8 C18.4 19.2 17.2 20.4 15.8 20.4 H8.2 C6.8 20.4 5.6 19.2 5.6 17.8 V6.2 C5.6 4.8 6.1 3.6 6.8 3.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Path d="M13.6 3.8 V8.4 H18.2" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Line x1={8.8} y1={12.8} x2={15.2} y2={12.8} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={8.8} y1={16.2} x2={13.0} y2={16.2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      case 'cpu':
        return (
          <G>
            <Rect x={6.4} y={6.4} width={11.2} height={11.2} rx={2.6} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Rect x={9.6} y={9.6} width={4.8} height={4.8} rx={1.1} fill={color} />
            <Line x1={9.4} y1={3.4} x2={9.4} y2={6.2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={14.6} y1={3.4} x2={14.6} y2={6.2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={9.4} y1={17.8} x2={9.4} y2={20.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={14.6} y1={17.8} x2={14.6} y2={20.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={3.4} y1={9.4} x2={6.2} y2={9.4} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={3.4} y1={14.6} x2={6.2} y2={14.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={17.8} y1={9.4} x2={20.6} y2={9.4} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={17.8} y1={14.6} x2={20.6} y2={14.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      /* ── Categories (14) ────────────────────────────────────────────── */
      case 'coffee':
        return (
          <G>
            <Path
              d="M4.8 9.2 H16.0 V14.6 C16.0 17.4 13.7 19.6 10.4 19.6 C7.1 19.6 4.8 17.4 4.8 14.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Path d="M16.0 10.2 H17.8 C19.2 10.2 20.2 11.2 20.2 12.6 C20.2 14.0 19.2 15.0 17.8 15.0 H16.0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M8.6 6.2 C8.6 5.2 9.4 4.8 9.4 3.8 M12.2 6.2 C12.2 5.2 13.0 4.8 13.0 3.8" fill="none" stroke={color} strokeWidth={1.65} strokeLinecap="round" />
          </G>
        );

      case 'ride':
        return (
          <G>
            <Path
              d="M5.6 11.4 L7.2 6.8 C7.6 5.7 8.6 5.0 9.8 5.0 H14.2 C15.4 5.0 16.4 5.7 16.8 6.8 L18.4 11.4"
              fill={color}
              fillOpacity={0.14}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Rect x={3.8} y={11.2} width={16.4} height={6.2} rx={2.2} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Circle cx={7.4} cy={14.3} r={1.0} fill={color} />
            <Circle cx={16.6} cy={14.3} r={1.0} fill={color} />
            <Line x1={6.6} y1={17.5} x2={6.6} y2={19.6} stroke={color} strokeWidth={2.1} strokeLinecap="round" />
            <Line x1={17.4} y1={17.5} x2={17.4} y2={19.6} stroke={color} strokeWidth={2.1} strokeLinecap="round" />
          </G>
        );

      case 'bag':
        return (
          <G>
            <Path d="M8.6 8.2 V6.8 C8.6 4.9 10.1 3.4 12.0 3.4 C13.9 3.4 15.4 4.9 15.4 6.8 V8.2" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path
              d="M5.4 8.2 H18.6 L19.6 17.6 C19.8 19.1 18.6 20.4 17.0 20.4 H7.0 C5.4 20.4 4.2 19.1 4.4 17.6 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Circle cx={9.4} cy={11.8} r={0.9} fill={color} />
            <Circle cx={14.6} cy={11.8} r={0.9} fill={color} />
          </G>
        );

      case 'bolt':
        return (
          <Path
            d="M13.4 3.4 L5.8 13.0 H11.6 L10.6 20.6 L18.2 11.0 H12.4 Z"
            fill={color}
            fillOpacity={active ? 0.9 : 0.22}
            stroke={color}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        );

      case 'tag':
        return (
          <G>
            <Path
              d="M4.2 6.8 C4.2 5.4 5.4 4.2 6.8 4.2 H11.4 C12.1 4.2 12.8 4.5 13.3 5.0 L19.2 10.9 C20.2 11.9 20.2 13.5 19.2 14.5 L14.5 19.2 C13.5 20.2 11.9 20.2 10.9 19.2 L5.0 13.3 C4.5 12.8 4.2 12.1 4.2 11.4 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Circle cx={8.4} cy={8.4} r={1.35} fill={color} />
          </G>
        );

      case 'repeat':
        return (
          <G>
            <Rect x={5.4} y={7.6} width={13.2} height={8.8} rx={4.4} fill={color} fillOpacity={0.14} />
            <Path d="M6.0 11.4 V10.2 C6.0 8.2 7.6 6.6 9.6 6.6 H18.2 M15.6 4.2 L18.4 6.6 L15.6 9.0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M18.0 12.6 V13.8 C18.0 15.8 16.4 17.4 14.4 17.4 H5.8 M8.4 15.0 L5.6 17.4 L8.4 19.8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );

      case 'signal':
        return (
          <G>
            <Circle cx={12} cy={17.8} r={2.0} fill={color} />
            <Path d="M8.6 14.6 C9.6 13.6 10.8 13.1 12.0 13.1 C13.2 13.1 14.4 13.6 15.4 14.6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M5.8 11.8 C7.5 10.1 9.6 9.2 12.0 9.2 C14.4 9.2 16.5 10.1 18.2 11.8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Path d="M3.4 9.0 C5.8 6.6 8.8 5.4 12.0 5.4 C15.2 5.4 18.2 6.6 20.6 9.0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeOpacity={0.48} />
          </G>
        );

      case 'heart':
        return (
          <Path
            d="M12.0 19.8 C12.0 19.8 4.2 15.0 4.2 9.5 C4.2 6.8 6.3 4.8 8.8 4.8 C10.3 4.8 11.4 5.6 12.0 6.6 C12.6 5.6 13.7 4.8 15.2 4.8 C17.7 4.8 19.8 6.8 19.8 9.5 C19.8 15.0 12.0 19.8 12.0 19.8 Z"
            fill={color}
            fillOpacity={active ? 0.95 : duo}
            stroke={color}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        );

      case 'book':
        return (
          <G>
            <Path
              d="M12.0 6.4 C10.2 5.1 7.6 4.6 4.4 5.2 V17.8 C7.6 17.2 10.2 17.7 12.0 19.0 C13.8 17.7 16.4 17.2 19.6 17.8 V5.2 C16.4 4.6 13.8 5.1 12.0 6.4 Z"
              fill={color}
              fillOpacity={duo}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Line x1={12} y1={6.4} x2={12} y2={19.0} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      case 'film':
        return (
          <G>
            <Rect x={3.4} y={5.0} width={17.2} height={14.0} rx={3.0} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Path d="M10.2 9.2 L15.2 12.0 L10.2 14.8 Z" fill={color} />
            <Line x1={6.8} y1={5.2} x2={6.8} y2={18.8} stroke={color} strokeWidth={1.5} strokeOpacity={0.45} />
          </G>
        );

      case 'scissors':
        return (
          <G>
            <Circle cx={7.2} cy={7.6} r={2.6} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Circle cx={7.2} cy={16.4} r={2.6} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Line x1={9.4} y1={9.0} x2={19.4} y2={16.2} stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={9.4} y1={15.0} x2={19.4} y2={7.8} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      case 'gift':
        return (
          <G>
            <Rect x={4.4} y={9.6} width={15.2} height={10.4} rx={2.4} fill={color} fillOpacity={duo} stroke={color} strokeWidth={sw} />
            <Path d="M3.6 9.6 H20.4" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={12} y1={9.6} x2={12} y2={20.0} stroke={color} strokeWidth={sw} />
            <Path
              d="M12.0 9.6 H8.4 C7.1 9.6 6.2 8.7 6.2 7.5 C6.2 6.3 7.1 5.4 8.3 5.4 C10.4 5.4 11.4 7.8 12.0 9.6 Z M12.0 9.6 H15.6 C16.9 9.6 17.8 8.7 17.8 7.5 C17.8 6.3 16.9 5.4 15.7 5.4 C13.6 5.4 12.6 7.8 12.0 9.6 Z"
              fill={color}
              fillOpacity={0.22}
              stroke={color}
              strokeWidth={1.7}
              strokeLinejoin="round"
            />
          </G>
        );

      case 'layers':
        return (
          <G>
            <Path
              d="M12.0 4.0 L20.0 8.4 L12.0 12.8 L4.0 8.4 Z"
              fill={color}
              fillOpacity={active ? 0.36 : 0.22}
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <Path d="M4.2 12.8 L12.0 17.0 L19.8 12.8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M4.2 16.4 L12.0 20.6 L19.8 16.4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.65} />
          </G>
        );

      case 'code':
        return (
          <G>
            <Rect x={3.8} y={5.6} width={16.4} height={12.8} rx={3.4} fill={color} fillOpacity={0.14} />
            <Path d="M8.6 8.4 L4.8 12.0 L8.6 15.6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M15.4 8.4 L19.2 12.0 L15.4 15.6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <Line x1={13.2} y1={7.4} x2={10.8} y2={16.6} stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </G>
        );

      default: {
        const _exhaustive: never = name;
        return _exhaustive;
      }
    }
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {renderGlyph()}
    </Svg>
  );
};
