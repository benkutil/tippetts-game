const pickup = [[0, 35.5, 2], [22.9, 35.7, 0.4]];
const depot = [[36, 42, 3], [32, 56, 3], [7, 56, 3], [-26, 52, 3], [-42, 37, 3], [-43, 24, 3], [-32, 20, 2], [-20, 20, 2], [-9.1, 20, 1.15]];

// Use only driving controls to reach the hook and the depot in the real game.
async function driveCourse(page, waypoints) {
  await page.evaluate(points => {
    const truck = window.truck;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    truck.pause();
    for (const [x, z, tolerance] of points) {
      let reached = false;
      for (let i = 0; i < 450; i++) {
        const state = truck.inspect();
        const dx = x - state.x;
        const dz = z - state.z;
        const distance = Math.hypot(dx, dz);
        if (distance < tolerance) {
          reached = true;
          break;
        }
        const angle = Math.atan2(dx, dz) - state.heading;
        const error = Math.atan2(Math.sin(angle), Math.cos(angle));
        truck.step(6, { throttle: clamp(distance * 0.07, 0.16, 0.35), steer: clamp(-error * 2.4, -1, 1) });
      }
      if (!reached) {
        const state = truck.inspect();
        throw new Error(`Could not reach ${x}, ${z}; truck at ${state.x.toFixed(1)}, ${state.z.toFixed(1)}`);
      }
    }
    truck.step(90, { brake: true });
  }, waypoints);
}
export { depot, driveCourse, pickup };
