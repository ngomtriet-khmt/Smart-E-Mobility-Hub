import type { VehicleType } from '@ehub/ui-common';
import { Bike, Motorbike } from 'lucide-react-native';

/** Biểu tượng theo loại xe: xe đạp điện → xe đạp, xe máy điện → xe máy. */
export function VehicleIcon({ type, size = 20, color }: { type?: VehicleType | null; size?: number; color: string }) {
  return type === 'E_MOTORBIKE' ? <Motorbike size={size} color={color} /> : <Bike size={size} color={color} />;
}
