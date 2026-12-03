/** Rapier kinematic-character tuning. Lengths are meters.
 *
 * Re-measured on a fixed 1/60 step, capsule 0.40 × 0.28, against flat ground,
 * isolated lips, and this courtyard. Do not loosen these independently.
 *
 * Skin 0.05 with stick -2 is the quiet pair: about 2 mm of vertical change per
 * step while walking. Skin 0.02 at the same stick steps ~33 mm. Stick -4 or
 * stronger at skin 0.05 steps 67–133 mm. At rest every skin from 0.01 to 0.12
 * is stable; the float you see is the offset itself, not jitter.
 *
 * Autostep 0.32 clears a 0.40 lip (round bottom adds ~0.08) and blocks 0.44.
 * The 0.90 memory plinth does not autostep. Stairs with 0.50 treads still
 * climb at a 0.34 rise, so a future riser must stay at or under 0.40.
 * Snap 0.22 keeps a 0.36 drop grounded. A 0.50 drop is airborne for 83 ms
 * (still inside coyote). The 1.10 terrace is airborne for 0.20 s, so coyote
 * has already expired. Nudge 0 wedges in corners; 0.0002 slides out.
 *
 * Jump apex is 1.21, not v²/2g = 1.28, because gravity is applied on the
 * launch step. Holding forward, that hop covers 1.52 m at a walk and 2.51 m
 * at a run. It clears the first terrace face. The upper mass (top at 2.30)
 * is still reachable: the two terraces overlap in z, and the solver steps
 * the seam during a jump. That is geometry, not a short jump. Separate or
 * raise that face before treating it as a gate. World gravity does not move
 * this kinematic body; it is here so a later dynamic prop falls at the same rate.
 */

/** World step. The character controller solves once per Rapier substep. */
export const PHYSICS_STEP = 1 / 60;
export const MAX_FRAME = 0.1;

/** Gap kept between the capsule and geometry. Zero jitters; large values float. */
export const SKIN = 0.05;
/** Downward catch after a step. See the measured drop limits above. */
export const SNAP = 0.22;
export const AUTOSTEP_HEIGHT = 0.32;
export const AUTOSTEP_MIN_WIDTH = 0.12;
/** Walkable slopes. Slide must be steeper, or the solver both climbs and slips. */
export const MAX_CLIMB_ANGLE = (50 * Math.PI) / 180;
export const MIN_SLIDE_ANGLE = (60 * Math.PI) / 180;
export const NORMAL_NUDGE = 0.0002;

export const GRAVITY = 25;
export const JUMP_SPEED = 8;
export const FALL_MAX = -22;
/** Downward bias while supported. Snap, not this, bridges the skin gap. */
export const GROUND_STICK = -2;
export const COYOTE = 0.12;
export const JUMP_BUFFER = 0.12;
export const AIR_CONTROL = 0.55;

export const WALK = 4.6;
export const RUN = 7.6;

export const CAPSULE_HALF = 0.4;
export const CAPSULE_RADIUS = 0.28;
/** Feet just above the ground so the first snap settles instead of dropping. */
export const SPAWN_Y = CAPSULE_HALF + CAPSULE_RADIUS + SKIN + 0.03;
