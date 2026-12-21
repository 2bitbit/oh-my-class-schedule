/** TXT 导入和本地课表共用节次、周次及星期解析规则。 */
import type { Course } from "./types";

export interface ScheduledCourse {
	readonly id: number;
	readonly course: Course;
	day: string;
	start: number;
	end: number;
	weeks: number[][];
}

const englishDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** 逐门验证，全部通过才返回。保留旧版字段，导入失败不会覆盖现有课表。 */
export function parseSchedule(text: string): ScheduledCourse[] {
	const lines = text.split(/\r?\n/).map((line, i) => ({ text: line.trim(), line: i + 1 })).filter((row) => row.text);
	const courses: ScheduledCourse[] = [];
	let section = "";
	for (let i = 0; i < lines.length;) {
		const { text: name, line } = lines[i];
		if (name.endsWith("大节")) {
			section = name;
			i++;
			continue;
		}
		const [, time, connection, location, teacher] = lines.slice(i, i + 5).map((row) => row.text);
		if (!teacher) {
			throw new Error(`第 ${line} 行「${name}」记录不完整，请依次填写课程名、节次、周次和星期、地点、教师。`);
		}
		const course = prepareCourse({ name, section, time, connection, location, teacher }, courses.length);
		if (!course) {
			throw new Error(`第 ${line} 行「${name}」的节次或周次有误。请按 01~02小节、[1-16周] 星期一 的格式填写。`);
		}
		courses.push(course);
		i += 5;
	}
	if (!courses.length) throw new Error("课表里没有课程，请检查 TXT 文件。");
	return courses;
}

/** 仅选本周上课的记录；不按周次上限展开数组。 */
export function coursesForWeek(courses: ScheduledCourse[], week: number): ScheduledCourse[] {
	return courses.filter(c => c.weeks.some(([from, to]) => from <= week && week <= to));
}

/** 兼容旧版的空周次（每周）、不带「周」的列表及英文星期。 */
export function prepareCourse(course: Course, id: number): ScheduledCourse | null {
	const time = course.time.match(/^\[?第?\s*(\d{1,2})(?:\s*[~～-]\s*(\d{1,2}))?\s*(?:小?节)?\]?$/);
	const when = course.connection.match(/^\[(.*?)\]\s*(\S+)$/);
	if (!time || !when) return null;
	const start = Number(time[1]);
	const end = Number(time[2] ?? time[1]);
	if (start < 1 || start > end || end > 12) return null;
	const day = /^星期([一二三四五六日])$/.exec(when[2])?.[1] ?? "日一二三四五六"[englishDays.indexOf(when[2])];
	if (!day) return null;
	const weeks: number[][] = [];
	if (!when[1]) weeks.push([1, Infinity]);
	else {
		for (const part of when[1].split(/[,，]/)) {
			const pair = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?\s*周?$/);
			if (!pair) return null;
			const from = Number(pair[1]);
			const to = Number(pair[2] ?? pair[1]);
			if (from < 1 || to < from || !Number.isSafeInteger(to)) return null;
			weeks.push([from, to]);
		}
	}
	return { id, course, day, start, end, weeks };
}
