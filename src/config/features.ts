// src/config/features.ts
//
// Product switches. Flip a value to turn a feature back on; nothing else needs to change.

/**
 * Video consultation booking. Off for this phase: patients can still see video options but they are greyed out
 * and cannot be booked. Existing video bookings keep displaying and stay manageable.
 */
export const VIDEO_CONSULTATION_ENABLED = false

/** Short hint shown next to a greyed-out video option. */
export const VIDEO_COMING_SOON_LABEL = 'Coming soon'
