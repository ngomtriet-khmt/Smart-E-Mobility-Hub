const EARTH_RADIUS_M = 6_371_000;

export class GeoPoint {
  constructor(
    private readonly latitude: number,
    private readonly longitude: number,
  ) {
    if (latitude < -90 || latitude > 90) throw new Error('latitude ngoài khoảng [-90, 90]');
    if (longitude < -180 || longitude > 180) throw new Error('longitude ngoài khoảng [-180, 180]');
  }

  getLatitude(): number {
    return this.latitude;
  }

  getLongitude(): number {
    return this.longitude;
  }

  /** Khoảng cách theo công thức haversine (mét). */
  distanceMetersTo(other: GeoPoint): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(other.latitude - this.latitude);
    const dLng = toRad(other.longitude - this.longitude);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(this.latitude)) * Math.cos(toRad(other.latitude)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
  }
}
