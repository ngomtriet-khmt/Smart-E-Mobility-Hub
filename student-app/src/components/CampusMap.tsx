import { CAMPUS_SHAPES, MAP_HEIGHT, MAP_WIDTH, project } from '@ehub/ui-common';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { usePalette } from '../state/base-ui';

export interface MapPin {
  id: string;
  latitude: number;
  longitude: number;
  label?: string;
  value?: string;
  color: string;
  selected?: boolean;
}

/** Bản đồ 2D sơ đồ hóa khu đô thị ĐHQG (react-native-svg), dùng chung phép chiếu với web. */
export function CampusMap({ pins, me, height = 260, onSelect }: { pins: MapPin[]; me?: { latitude: number; longitude: number } | null; height?: number; onSelect?: (id: string) => void }) {
  const p = usePalette();
  const fill = { road: p.mapRoad, water: p.mapWater, block: p.mapBlock, green: p.mapLand } as const;
  const mePos = me ? project(me.latitude, me.longitude) : null;
  const [width, setWidth] = useState(358);

  // Khung nhìn ôm lấy các Hub và vị trí của bạn, giữ đúng tỷ lệ khung chứa để không cắt mất điểm nào.
  const pts = [...pins.map((pin) => project(pin.latitude, pin.longitude)), ...(mePos ? [mePos] : [])];
  const pad = 110;
  let minX = pts.length ? Math.min(...pts.map((q) => q.x)) - pad : 0;
  let maxX = pts.length ? Math.max(...pts.map((q) => q.x)) + pad : MAP_WIDTH;
  let minY = pts.length ? Math.min(...pts.map((q) => q.y)) - pad : 0;
  let maxY = pts.length ? Math.max(...pts.map((q) => q.y)) + pad + 40 : MAP_HEIGHT;
  const aspect = width / height;
  let w = Math.max(360, maxX - minX);
  let h = Math.max(360 / aspect, maxY - minY);
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  minX = cx - w / 2;
  minY = cy - h / 2;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width || 358)} style={{ height, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: p.border, backgroundColor: p.mapLand }}>
      <Svg width="100%" height="100%" viewBox={`${minX} ${minY} ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
        <Rect x={-2000} y={-2000} width={MAP_WIDTH + 4000} height={MAP_HEIGHT + 4000} fill={p.mapLand} />
        {CAMPUS_SHAPES.map((s, i) => (
          <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} fill={fill[s.kind]} />
        ))}
        {CAMPUS_SHAPES.filter((s) => s.label && s.kind !== 'road').map((s, i) => (
          <SvgText key={`l${i}`} x={s.x + s.w / 2} y={s.y + s.h / 2 + 8} fontSize={24} fill={p.textSubtle} textAnchor="middle" opacity={0.7}>
            {s.label}
          </SvgText>
        ))}
        {mePos && (
          <G>
            <Circle cx={mePos.x} cy={mePos.y} r={46} fill={p.primary} opacity={0.15} />
            <Circle cx={mePos.x} cy={mePos.y} r={18} fill={p.primary} stroke="#fff" strokeWidth={6} />
          </G>
        )}
        {pins.map((pin) => {
          const { x, y } = project(pin.latitude, pin.longitude);
          const r = pin.selected ? 34 : 28;
          return (
            <G key={pin.id} onPress={onSelect ? () => onSelect(pin.id) : undefined}>
              <Circle cx={x} cy={y} r={r} fill={pin.color} stroke="#fff" strokeWidth={6} />
              {pin.value ? (
                <SvgText x={x} y={y + 9} fontSize={26} fontWeight="bold" fill="#fff" textAnchor="middle">
                  {pin.value}
                </SvgText>
              ) : null}
              {pin.label ? (
                <SvgText x={x} y={y + r + 30} fontSize={24} fontWeight="bold" fill={p.text} textAnchor="middle">
                  {pin.label}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
