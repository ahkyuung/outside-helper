// Step-boundary alert — getready-timer-design.md §7: fires once when a task
// crosses from remaining time into overtime. Two short oscillator tones (no
// audio asset file) + a vibration. Every entry point degrades silently
// (try/catch) since Web Audio and the Vibration API are both optional and
// neither exists during SSR.
//
// The red screen flash called out alongside this in the design is rendered
// by the caller instead: `RunScreen` already knows the exact tick where the
// 0-crossing happens (that's the same call site that invokes
// `fireStepAlert()`), so it just flips its own local "flashing" state there
// — a separate pub/sub hook here would just be indirection for something the
// caller already has synchronously.

/** Safari's legacy prefixed constructor — kept out of the DOM lib types. */
interface WindowWithWebkitAudio extends Window {
	webkitAudioContext?: typeof AudioContext;
}

let audioContext: AudioContext | null = null;

const getAudioContext = (): AudioContext | null => {
	if (audioContext) {
		return audioContext;
	}
	if (typeof window === "undefined") {
		return null;
	}
	const Ctor =
		window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
	if (!Ctor) {
		return null;
	}
	audioContext = new Ctor();
	return audioContext;
};

/**
 * Unlocks audio playback for the session. Must be called from inside a user
 * gesture handler (the 시작 tap) — mobile browsers suspend/block audio
 * contexts created or resumed outside of one.
 */
export const unlockAudio = (): void => {
	try {
		const ctx = getAudioContext();
		if (ctx?.state === "suspended") {
			void ctx.resume();
		}
	} catch {
		// Web Audio unsupported or blocked — the run continues silently.
	}
};

const TONE_DURATION_SEC = 0.12;
const TONE_GAP_SEC = 0.05;
const TONE_FREQUENCIES_HZ = [880, 660] as const;
const VIBRATE_PATTERN_MS = [200, 100, 200];

const playTone = (
	ctx: AudioContext,
	startAt: number,
	frequencyHz: number,
): void => {
	const oscillator = ctx.createOscillator();
	const gain = ctx.createGain();
	oscillator.type = "sine";
	oscillator.frequency.value = frequencyHz;
	gain.gain.setValueAtTime(0.2, startAt);
	gain.gain.exponentialRampToValueAtTime(0.0001, startAt + TONE_DURATION_SEC);
	oscillator.connect(gain);
	gain.connect(ctx.destination);
	oscillator.start(startAt);
	oscillator.stop(startAt + TONE_DURATION_SEC);
};

/** Fires once per step boundary (0-crossing) — two short tones + vibration. */
export const fireStepAlert = (): void => {
	try {
		const ctx = getAudioContext();
		if (ctx) {
			const startAt = ctx.currentTime;
			playTone(ctx, startAt, TONE_FREQUENCIES_HZ[0]);
			playTone(
				ctx,
				startAt + TONE_DURATION_SEC + TONE_GAP_SEC,
				TONE_FREQUENCIES_HZ[1],
			);
		}
	} catch {
		// Web Audio unsupported or blocked — degrade to vibration/flash only.
	}
	try {
		navigator.vibrate?.(VIBRATE_PATTERN_MS);
	} catch {
		// Vibration unsupported — degrade silently.
	}
};
