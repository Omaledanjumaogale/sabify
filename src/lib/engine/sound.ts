import { browser } from '$app/environment';
import { writable } from 'svelte/store';
import { safeGet, safeSet } from '$lib/engine/safeStorage';

const KEY = 'sabify.sound';

function initial() {
	if (!browser) return true;
	return safeGet('local', KEY) !== 'off';
}

export const soundOn = writable(initial());
if (browser) {
	soundOn.subscribe((v) => {
		safeSet('local', KEY, v ? 'on' : 'off');
	});
}

let ctx: AudioContext | null = null;

function context() {
	if (!browser) return null;
	if (!ctx) {
		const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!Ctor) return null;
		ctx = new Ctor();
	}
	return ctx;
}

export function playTone(kind: 'correct' | 'wrong' | 'click' | 'level' | 'win' | 'move' | 'power' | 'pop' = 'click') {
	if (!browser) return;
	let enabled = true;
	soundOn.subscribe((v) => (enabled = v))();
	if (!enabled) return;
	const ac = context();
	if (!ac) return;
	if (ac.state === 'suspended') void ac.resume();
	const notes: Record<string, number[]> = {
		correct: [523.25, 659.25, 783.99],
		wrong: [220, 174.61],
		click: [440],
		level: [523.25, 659.25, 783.99, 1046.5],
		win: [523.25, 659.25, 783.99, 1046.5, 1318.5],
		move: [392, 493.88],
		power: [261.63, 329.63, 392, 523.25],
		pop: [660]
	};
	const seq = notes[kind];
	const start = ac.currentTime;
	seq.forEach((freq, i) => {
		const osc = ac.createOscillator();
		const gain = ac.createGain();
		osc.type = kind === 'wrong' ? 'sawtooth' : 'sine';
		osc.frequency.value = freq;
		gain.gain.setValueAtTime(0.0001, start);
		gain.gain.exponentialRampToValueAtTime(0.09, start + 0.01 + i * 0.09);
		gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22 + i * 0.09);
		osc.connect(gain).connect(ac.destination);
		osc.start(start + i * 0.09);
		osc.stop(start + 0.24 + i * 0.09);
	});
}
