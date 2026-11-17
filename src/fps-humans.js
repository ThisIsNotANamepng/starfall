// Optional glTF human figures for the FPS (owned by the "humans" agent; see journal/humans.md).
// CONTRACT
//   export async function loadHumans() -> null | { actor(kind, team, scale, name) -> handle | null }
//   Return null (or throw) when the asset can't load: fps-models.js then builds its procedural figures. actor() returns null for kinds it
//   doesn't cover (aliens, robots, drones…), so only the human kinds use the glTF.
//   handle = { group, upper, head, flash, update(dt, s) } where s = { alive, deadT, speed (m/s), fwd (-1..1, + = forward), pitch, flinch, firing, crouch, time }.
//   fps.js animate() positions/rotates handle.group while alive and calls update() every frame instead of its leg/torso code (also after death).
//   `upper`/`head` must exist (fps.js attaches name tags / cones to group and reads head for some effects); `flash` = muzzle flash Mesh (visible toggled by fps.js).
export async function loadHumans() { return null; }
