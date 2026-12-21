/** 以第一周周一为锚点，核对跨周、列位置和节次时间。 */
import assert from "node:assert/strict";
import test from "node:test";
import {
	currentWeek,
	firstMonday,
	isWeekend,
	localDate,
	weekDays,
} from "../src/calendar.ts";
import { defaultTimes, isTimeRange, slotLabel } from "../src/times.ts";

const monday = "2026-09-07";

test("本地周六、周日默认展开无课周末，工作日默认折叠", () => {
	for (const hour of [0, 23]) {
		for (let date = 6; date <= 14; date++) {
			const today = localDate(new Date(2026, 8, date, hour, 59));
			assert.equal(isWeekend(today), [6, 12, 13].includes(date), today);
		}
	}
});

test("周日开头时，第一周周日是 9 月 6 日，下一周从 13 日零点开始", () => {
	assert.equal(currentWeek("2026-09-05", monday, true), 0);
	assert.equal(currentWeek("2026-09-06", monday, true), 1);
	assert.equal(currentWeek("2026-09-12", monday, true), 1);
	assert.equal(currentWeek("2026-09-13", monday, true), 2);
	assert.equal(firstMonday("2026-09-06", true), monday);
});

test("周一开头时，周日从凌晨到深夜都属同一周", () => {
	for (const hour of [0, 8, 12, 23]) {
		const today = localDate(new Date(2026, 8, 13, hour, 59));
		assert.equal(currentWeek(today, monday, false), 1);
		assert.equal(firstMonday(today, false), monday);
	}
	assert.equal(currentWeek("2026-09-14", monday, false), 2);
});

test("日期与列一起变换，折叠周末不改变工作日对应日期", () => {
	const sundayFirst = weekDays(monday, 1, true, true);
	const mondayFirst = weekDays(monday, 1, false, true);
	assert.deepEqual(sundayFirst.map((d) => d.name), [..."日一二三四五六"]);
	assert.deepEqual(mondayFirst.map((d) => d.name), [..."一二三四五六日"]);
	assert.equal(sundayFirst[0].date, "2026-09-06");
	assert.equal(mondayFirst[6].date, "2026-09-13");
	for (const start of [true, false]) {
		assert.deepEqual(weekDays(monday, 1, start, false), mondayFirst.slice(0, 5));
	}
});

test("跨年、闰日和夏令时周的日期与周数互为逆运算", () => {
	for (const start of ["2024-01-01", "2026-02-23", "2026-10-26"]) {
		for (const sunday of [true, false]) {
			for (let week = 1; week <= 20; week++) {
				for (const day of weekDays(start, week, sunday, true)) {
					assert.equal(currentWeek(day.date, start, sunday), week);
					assert.equal("日一二三四五六"[new Date(day.date).getUTCDay()], day.name);
				}
			}
		}
	}
});

test("每组小节分别显示起止时间，第十一、十二节不虚构默认时间", () => {
	assert.deepEqual(Array.from({ length: 10 }, (_, i) => slotLabel(defaultTimes, i + 1)), [
		"8:00-", "-9:40", "10:00-", "-11:40", "14:30-", "-16:00", "16:10-", "-17:40", "19:00-", "-20:40",
	]);
	assert.equal(slotLabel(defaultTimes, 11), "");
	assert.equal(slotLabel([...defaultTimes, ["21:00", "22:30"]], 12), "-22:30");
});

test("不接受相同、倒序、损坏或超出日内范围的时间", () => {
	assert.ok(defaultTimes.every(isTimeRange));
	assert.ok(isTimeRange(["00:00", "23:59"]));
	for (const bad of [null, ["08:00"], ["24:00", "25:00"], ["08:60", "10:00"], ["08:00", "08:00"], ["08:00", "07:00"]]) {
		assert.equal(isTimeRange(bad), false);
	}
});
