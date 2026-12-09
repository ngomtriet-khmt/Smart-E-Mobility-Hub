import { addMinutes } from '../../common/util/time.util';

/** Khung thời gian [startTime, endTime) – UC06, UC16, UC18. */
export class TimeSlot {
  constructor(
    private readonly startTime: Date,
    private readonly endTime: Date,
  ) {
    if (!(startTime.getTime() < endTime.getTime())) {
      throw new Error('startTime phải trước endTime');
    }
  }

  getStartTime(): Date {
    return this.startTime;
  }

  getEndTime(): Date {
    return this.endTime;
  }

  overlapsWith(other: TimeSlot): boolean {
    return this.startTime < other.endTime && other.startTime < this.endTime;
  }

  /** true nếu currentTime vẫn nằm trong khoảng ân hạn tính từ đầu khung giờ. */
  isWithinGraceMinutes(currentTime: Date, minutes: number): boolean {
    return currentTime.getTime() <= addMinutes(this.startTime, minutes).getTime();
  }

  durationMinutes(): number {
    return Math.round((this.endTime.getTime() - this.startTime.getTime()) / 60_000);
  }
}
