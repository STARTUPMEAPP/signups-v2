/**
 * How many places are still free at an event.
 * Never goes below 0, even if more people signed up than there are places.
 * (Only for display: the real seat limit is enforced in the database.)
 */
export function placesLeft(seatLimit: number, taken: number): number {
  return Math.max(seatLimit - taken, 0);
}
