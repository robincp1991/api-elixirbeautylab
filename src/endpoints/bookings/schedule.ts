export const SALON_TIME_ZONE = "America/Chicago";
export const SLOT_INTERVAL_MINUTES = 30;
export const SLOT_LOCK_MINUTES = 15;
export const MIN_ADVANCE_HOURS = 48;

export function parseLocalDate(value: string) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(Date.UTC(year, month - 1, day));
	if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
	const weekday = date.getUTCDay();
	return { year, month, day, weekday, dayOrder: weekday === 0 ? 7 : weekday };
}

export function localDateTimeToUtc(date: string, minutesAfterMidnight: number) {
	const parsed = parseLocalDate(date);
	if (!parsed) return null;
	const targetWallClock = Date.UTC(parsed.year, parsed.month - 1, parsed.day, 0, minutesAfterMidnight);
	const guess = new Date(targetWallClock);
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: SALON_TIME_ZONE,
		year: "numeric", month: "2-digit", day: "2-digit",
		hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
	}).formatToParts(guess);
	const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
	const wallClockAtGuess = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
	const offset = wallClockAtGuess - guess.getTime();
	return new Date(targetWallClock - offset);
}

export function localDateTimeParts(value: string | Date) {
	const date = value instanceof Date ? value : new Date(value);
	if (!Number.isFinite(date.getTime())) return null;
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: SALON_TIME_ZONE,
		year: "numeric", month: "2-digit", day: "2-digit",
		hour: "2-digit", minute: "2-digit", hourCycle: "h23",
	}).formatToParts(date);
	const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
	return {
		date: `${get("year")}-${String(get("month")).padStart(2, "0")}-${String(get("day")).padStart(2, "0")}`,
		minutes: get("hour") * 60 + get("minute"),
	};
}

export function parseBusinessHours(value: string) {
	const match = /^\s*(\d{1,2}):(\d{2})\s*(am|pm)\s*[–—-]\s*(\d{1,2}):(\d{2})\s*(am|pm)\s*$/i.exec(value);
	if (!match) return null;
	const toMinutes = (hourText: string, minuteText: string, period: string) => {
		let hour = Number(hourText) % 12;
		if (period.toLowerCase() === "pm") hour += 12;
		return hour * 60 + Number(minuteText);
	};
	const open = toMinutes(match[1], match[2], match[3]);
	const close = toMinutes(match[4], match[5], match[6]);
	return close > open ? { open, close } : null;
}

export function getSlotKeys(start: Date, durationMinutes: number) {
	const lockCount = Math.ceil(durationMinutes / SLOT_LOCK_MINUTES);
	return Array.from({ length: lockCount }, (_, index) => new Date(start.getTime() + index * SLOT_LOCK_MINUTES * 60_000).toISOString());
}

export function formatSlotLabel(date: Date) {
	return new Intl.DateTimeFormat("en-US", {
		timeZone: SALON_TIME_ZONE,
		hour: "numeric", minute: "2-digit", hour12: true,
	}).format(date);
}
