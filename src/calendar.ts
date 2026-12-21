/** 只在取今天时读本地时钟。纯日期按 UTC 日序计算，避免时区和夏令时改变天数。 */
const DAY = 86_400_000;
const weekdays = "日一二三四五六";

/** 设备本地的年月日，不包含时间和时区。 */
export function localDate(now: Date): string {
	return iso(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/** 传入设备本地的纯日期，不受当前翻到的教学周影响。 */
export function isWeekend(today: string): boolean {
	const day = new Date(today).getUTCDay();
	return day === 6 || day === 0;
}

/** 返回所选教学周的周一，保持旧版「第一周周一」的存储含义。 */
export function firstMonday(date: string, sundayFirst: boolean): string {
	const day = new Date(date).getUTCDay();
	const offset = day === 0 && !sundayFirst ? -6 : 1 - day;
	return iso(Date.parse(date) + offset * DAY);
}

/** 保留开学前的零或负周次，避免误高亮第一周。 */
export function currentWeek(today: string, monday: string, sundayFirst: boolean): number {
	const days = (Date.parse(today) - Date.parse(monday)) / DAY;
	return 1 + Math.floor((days + Number(sundayFirst)) / 7);
}

/** 表头、今日高亮和课程列共同使用同一组可见日期。 */
export function weekDays(monday: string, week: number, sundayFirst: boolean, weekend: boolean): { name: string; date: string }[] {
	const start = Date.parse(monday) + ((week - 1) * 7 - Number(weekend && sundayFirst)) * DAY;
	return Array.from({ length: weekend ? 7 : 5 }, (_, index) => {
		const time = start + index * DAY;
		return { name: weekdays[new Date(time).getUTCDay()], date: iso(time) };
	});
}

/** 与日期输入框及历史存储共用 YYYY-MM-DD。 */
function iso(time: number): string {
	return new Date(time).toISOString().split("T")[0];
}
