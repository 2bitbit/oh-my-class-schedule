/** 只为手动翻周播放过渡。先更新真实课表，动画不阻塞下一次点击。 */
import { nextTick, onUnmounted, type Ref } from "vue";

type Direction = -1 | 1;
const items = ".course-wrapper, .header-cell, .time-cell, .grid-column-bg, .time-divider";
const labels = ".week-display, .week-date";
const duration = 240;
const handoff = 80;
const offset = handoff / duration;
const easing = "cubic-bezier(.2,.7,.2,1)";

/** 连点时从当前可见位置接续，不排队，也不留下可交互的旧课程。 */
export function useWeekNavigation(week: Ref<number>, root: Readonly<Ref<HTMLElement | null>>) {
	const running = new Set<Animation>();
	const temporary = new Set<HTMLElement>();
	let revision = 0;
	onUnmounted(stop);

	return async (direction: Direction): Promise<void> => {
		if (week.value + direction < 1) return;
		const app = root.value;
		if (!app?.animate || !matchMedia("(prefers-reduced-motion: no-preference)").matches) {
			stop();
			week.value += direction;
			return;
		}

		const grid = app.querySelector<HTMLElement>(".schedule-grid");
		const before = positions(grid);
		const oldText = new Map(Array.from(app.querySelectorAll<HTMLElement>(labels), node => [node, node.textContent]));
		stop();
		grid?.style.setProperty("--week-handoff", `${handoff}ms`);
		const turn = revision;
		week.value += direction;
		await nextTick();
		if (turn !== revision) return;

		const after = positions(grid);
		const bounds = grid?.getBoundingClientRect();
		for (const label of app.querySelectorAll<HTMLElement>(labels)) {
			const text = oldText.get(label);
			if (text) {
				const prior = document.createElement("span");
				prior.textContent = text;
				prior.style.cssText = "position:absolute;inset:0;text-align:center";
				label.after(prior);
				exit(prior, direction, true);
			}
			enter(label, direction, true);
		}
		for (const [node, end] of after) {
			const start = before.get(node);
			if (!start) {
				enter(node, direction);
			} else if (start.x !== end.x || start.y !== end.y || start.width !== end.width || start.height !== end.height) {
				// 仅在周末列、晚课行伸缩时移动沿用的卡片，普通切周保持原位。
				const move = `translate(${start.x - end.x}px, ${start.y - end.y}px)`;
				const scale = `scale(${start.width / end.width}, ${start.height / end.height})`;
				play(node, [{ transformOrigin: "0 0", transform: `${move} ${scale}` }, { transformOrigin: "0 0", transform: "none" }]);
			}
		}
		if (!grid || !bounds) return;
		let outgoing: HTMLElement | undefined;
		for (const [node, rect] of before) {
			if (after.has(node) || !node.matches(".course-wrapper")) continue;
			// 旧卡片按上一帧位置淡出，脱离网格，避免撑回已折叠的行列。
			if (!outgoing) {
				outgoing = document.createElement("div");
				outgoing.style.cssText = "position:absolute;inset:0;overflow:hidden;z-index:2";
				grid.append(outgoing);
				exit(outgoing, direction);
			}
			const card = node.firstElementChild;
			if (!(card instanceof HTMLElement)) continue;
			Object.assign(card.style, {
				position: "absolute", left: `${rect.x - bounds.x}px`, top: `${rect.y - bounds.y}px`,
				width: `${rect.width}px`, height: `${rect.height}px`,
			});
			outgoing.append(card);
		}
	};

	/** 同格换课时等旧字退出再显示新字，整个操作仍在 240 毫秒内完成。 */
	function enter(element: HTMLElement, direction: Direction, text = false): void {
		const transform = `translateX(${direction * (text ? 7 : 12)}px)`;
		// 同一时刻交接两段文字，避免周次和日期在中间帧完全消失。
		play(element, [
			{ opacity: 0, transform },
			{ opacity: 0, transform, offset },
			{ opacity: text ? 0.65 : 0, transform, offset, easing },
			{ opacity: 1, transform: "none" },
		], { easing: "linear" });
	}

	/** 离场内容不接受指针操作，不重复播报；结束时保持透明直至清理。 */
	function exit(element: HTMLElement, direction: Direction, text = false): void {
		element.setAttribute("aria-hidden", "true");
		element.style.pointerEvents = "none";
		element.style.opacity = "0";
		temporary.add(element);
		const transform = `translateX(${-direction * (text ? 7 : 10)}px)`;
		play(element, [
			{ opacity: 1, transform: "none", easing: "ease-in" },
			{ opacity: text ? 0.65 : 0, transform, offset },
			{ opacity: 0, transform, offset },
			{ opacity: 0, transform },
		], { easing: "linear" });
	}

	/** 不保留已完成的动画或离场图层。 */
	function play(element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions = {}): void {
		const animation = element.animate(frames, { duration, easing, ...options });
		running.add(animation);
		animation.onfinish = animation.oncancel = () => {
			running.delete(animation);
			if (temporary.delete(element)) element.remove();
			if (!running.size) root.value?.querySelector<HTMLElement>(".schedule-grid")?.style.removeProperty("--week-handoff");
		};
	}

	/** 主动结束上一轮，避免迟到的回调清理新一轮内容。 */
	function stop(): void {
		revision++;
		for (const animation of running) animation.cancel();
		running.clear();
		for (const node of temporary) node.remove();
		temporary.clear();
	}
}

/** 批量读取网格位置，和动画写入分开，避免反复强制布局。 */
function positions(grid: HTMLElement | null): Map<HTMLElement, DOMRect> {
	const rects = new Map<HTMLElement, DOMRect>();
	grid?.querySelectorAll<HTMLElement>(items).forEach((node) => {
		const rect = node.getBoundingClientRect();
		if (rect.width && rect.height) rects.set(node, rect);
	});
	return rects;
}
