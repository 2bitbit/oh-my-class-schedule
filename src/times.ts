/** 每两小节共享一组日内起止时间；第六组仅在用户设置后出现。 */
export type TimeRange = [string, string];

export const defaultTimes: TimeRange[] = [
	["08:00", "09:40"],
	["10:00", "11:40"],
	["14:30", "16:00"],
	["16:10", "17:40"],
	["19:00", "20:40"],
];

/** 只接受原生时间控件的 HH:mm 格式，确保字符串比较按钟点排序。 */
export function isTimeRange(value: unknown): value is TimeRange {
	return Array.isArray(value) && value.length === 2 &&
		value.every((t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
		value[0] < value[1];
}

/** 单号节次显示开始时间，双号显示结束时间。 */
export function slotLabel(times: TimeRange[], slot: number): string {
	const range = times[Math.floor((slot - 1) / 2)];
	if (!range) return "";
	const time = range[(slot - 1) % 2].replace(/^0/, "");
	return slot % 2 ? `${time}-` : `-${time}`;
}
