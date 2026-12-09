/** Đồng hồ hệ thống, gom về một chỗ để test và demo dễ điều khiển thời gian. */
export const Clock = {
  offsetMs: 0,
  now(): Date {
    return new Date(Date.now() + this.offsetMs);
  },
};
