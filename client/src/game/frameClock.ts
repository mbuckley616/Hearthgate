/**
 * The frame loop's clock. Two callers step it: animation frames, whose
 * timestamp is when the frame began, and the keep-alive worker, which reads
 * `performance.now()` while frames stall. After a long frame the next
 * animation frame's timestamp is often earlier than the worker's reading, so
 * the clock never moves back: a stamp behind it is a zero step, and the
 * time between the two is counted once, not twice (the critic, 4 Dec: a page
 * at 150 to 470 ms frames counted 19% of its time twice and sent more
 * commands than the server ticks).
 */
export function stepFrameClock(last: number, now: number): { dt: number; last: number } {
  if (now <= last) return { dt: 0, last };
  return { dt: (now - last) / 1000, last: now };
}
