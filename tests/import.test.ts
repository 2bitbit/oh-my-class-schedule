/** 参考文件、Agent 示例和旧课表都走同一条导入路径。 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { coursesForWeek, parseSchedule } from "../src/schedule.ts";

const sample = readFileSync(new URL("../docs/参考格式.txt", import.meta.url), "utf8");
const prompt = readFileSync(new URL("../docs/Agent提示词.txt", import.meta.url), "utf8");

test("Agent 示例直接可导入，单双周和单节不会错位", () => {
	assert.ok(prompt.replaceAll("\r", "").includes(sample.trim().replaceAll("\r", "")));
	const courses = parseSchedule(sample);
	assert.equal(courses.length, 3);
	assert.deepEqual(coursesForWeek(courses, 3).map(({ day, start, end }) => [day, start, end]), [["三", 5, 5]]);
	assert.deepEqual(coursesForWeek(courses, 2).map(({ day, start, end }) => [day, start, end]), [["一", 1, 2], ["日", 11, 12]]);
});

test("兼容旧标题、周次空格、英文星期和 Windows 文本", () => {
	const text = "\uFEFF第一一一大节\r\n\r\n数学\r\n01~04小节\r\n[1, 3-5] Sunday\r\n教室\r\n教师";
	const courses = parseSchedule(text);
	assert.equal(courses[0].course.section, "第一一一大节");
	assert.equal(coursesForWeek(courses, 4)[0].day, "日");
	assert.equal(coursesForWeek(courses, 2).length, 0);
	assert.equal(coursesForWeek(parseSchedule(text.replace("[1, 3-5] Sunday", "[] 星期六")), 12)[0].day, "六");
});

test("不展开巨大的周次区间，也不混入非本周的周末课", () => {
	const courses = parseSchedule("课程\n09~10小节\n[2-999999999周] 星期六\n地点\n教师");
	assert.equal(coursesForWeek(courses, 1).length, 0);
	assert.equal(coursesForWeek(courses, 2).length, 1);
});

test("切周复用同一条课的计算结果，持久化不包含渲染字段", () => {
	const courses = parseSchedule(sample);
	assert.equal(coursesForWeek(courses, 1)[0], coursesForWeek(courses, 2)[0]);
	assert.deepEqual(Object.keys(courses[0].course).sort(),
		["connection", "location", "name", "section", "teacher", "time"]);
});

test("兼容逐项带周字的旧格式，地点末尾的大节不当作标题", () => {
	const courses = parseSchedule("课程\n第01~02小节\n[1周, 3周] 星期一\n自习室第一大节\n教师");
	assert.equal(coursesForWeek(courses, 3)[0].course.location, "自习室第一大节");
	assert.equal(coursesForWeek(courses, 2).length, 0);
});

test("整份文本验证后才可导入，拒绝空课表、残缺记录、非法周次与越界节次", () => {
	for (const text of ["", "第一大节", `${sample}\n残缺`, sample.replace("01~02", "02~01"), sample.replace("11~12", "11~13"), sample.replace("星期一", "星期八"), sample.replace("1-2,4,6-8", "8-1"), sample.replace("1-2,4,6-8", "1-6单"), sample.replace("1-2,4,6-8", "0")]) {
		assert.throws(() => parseSchedule(text), /课表|第.*行/);
	}
});
