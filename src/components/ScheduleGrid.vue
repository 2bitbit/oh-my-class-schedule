<script setup lang="ts">
/** 表头和课程使用同一列顺序，不让周末折叠影响课程所在的日期。 */
import { computed, ref, useTemplateRef } from 'vue';
import { weekDays } from '../calendar';
import { coursesForWeek, type ScheduledCourse } from '../schedule';
import { defaultTimes, isTimeRange, slotLabel, type TimeRange } from '../times';
import CourseCard from './CourseCard.vue';

const props = defineProps<{
  courses: ScheduledCourse[];
  theme: string;
  currentWeek: number;
  startDate: string;
  today: string;
  sundayFirst: boolean;
  showWeekend: boolean;
}>();

const active = computed(() => coursesForWeek(props.courses, props.currentWeek));
const days = computed(() => {
  const weekend = props.showWeekend || active.value.some(c => c.day === '六' || c.day === '日');
  return weekDays(props.startDate, props.currentWeek, props.sundayFirst, weekend);
});
const rows = computed(() => active.value.some(c => c.end > 10) ? 12 : 10);
const columns = computed(() => Object.fromEntries(days.value.map((day, i) => [day.name, i + 2])));

const TIMES_KEY = 'oh-my-schedule-times';
const times = ref<TimeRange[]>(loadTimes());
const labels = computed(() => Array.from({ length: rows.value }, (_, i) => slotLabel(times.value, i + 1)));
const editor = useTemplateRef<HTMLDialogElement>('editor');
const group = ref(0);
const draft = ref<TimeRange>(['', '']);
const error = ref('');

/** 使用独立草稿；取消、Esc 或点击遮罩都不会更改原时间。 */
function editTime(slot: number): void {
  group.value = Math.floor((slot - 1) / 2);
  draft.value = [...(times.value[group.value] ?? ['', ''])];
  error.value = '';
  editor.value?.showModal();
}

/** 只在完整、有效的时间段写入本地后更新表格。 */
function saveTime(): void {
  if (!isTimeRange(draft.value)) {
    error.value = '结束时间要晚于开始时间。';
    return;
  }
  const next = times.value.slice();
  next[group.value] = draft.value;
  try {
    localStorage.setItem(TIMES_KEY, JSON.stringify(next));
    times.value = next;
    editor.value?.close();
  } catch {
    error.value = '保存失败，请检查设备存储空间。';
  }
}

/** 新安装使用五组默认时间，有第十一、十二节时可以补设第六组。 */
function loadTimes(): TimeRange[] {
  const saved = localStorage.getItem(TIMES_KEY);
  if (saved === null) return defaultTimes;
  try {
    const value: unknown = JSON.parse(saved);
    if (Array.isArray(value) && [5, 6].includes(value.length) && value.every(isTimeRange)) return value;
    throw new Error('节次时间格式不正确');
  } catch (cause) {
    console.error('无法读取节次时间，暂用默认时间', cause);
    return defaultTimes;
  }
}
</script>

<template>
  <div class="schedule-container">
    <div class="schedule-grid" :style="{ '--days': days.length, '--rows': rows }">
      <template v-for="(day, i) in days" :key="day.name">
        <div class="header-cell" :class="{ 'is-today-header': day.date === today }"
          :style="{ gridColumn: i + 2 }" :aria-current="day.date === today ? 'date' : undefined">
          <span>{{ day.name }}</span>
          <time :datetime="day.date"><span class="week-date">{{ day.date.slice(-5).replace('-', '.') }}</span></time>
        </div>
        <div class="grid-column-bg" :class="{ 'is-today-column': day.date === today }" :style="{ gridColumn: i + 2 }"></div>
      </template>

      <button v-for="slot in rows" :key="slot" type="button" class="time-cell" :style="{ gridRow: slot + 1 }"
        :aria-label="`第 ${slot} 节 ${labels[slot - 1]}，修改时间`" title="修改上课时间" @click="editTime(slot)">
        <strong>{{ slot }}</strong>
        <span>{{ labels[slot - 1] || '设置' }}</span>
      </button>
      <div v-for="line in [6, 10]" :key="`line-${line}`" class="time-divider" :style="{ gridRow: line }"></div>

      <div v-for="entry in active" :key="`course-${entry.id}`" class="course-wrapper"
        :style="{ gridColumn: columns[entry.day], gridRow: `${entry.start + 1} / ${entry.end + 2}` }">
        <CourseCard :course="entry.course" :theme="theme" />
      </div>
    </div>

    <dialog ref="editor" aria-labelledby="time-title" @click.self="editor?.close()">
      <form class="panel" @submit.prevent="saveTime" @input="error = ''">
        <h2 id="time-title">第 {{ group * 2 + 1 }}–{{ group * 2 + 2 }} 节</h2>
        <div class="time-fields">
          <label>开始时间<input type="time" required v-model="draft[0]" /></label>
          <label>结束时间<input type="time" required v-model="draft[1]" /></label>
        </div>
        <span v-if="error" role="alert">{{ error }}</span>
        <div class="time-fields">
          <button class="secondary-btn" type="button" @click="editor?.close()">取消</button>
          <button class="import-btn" type="submit">保存</button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.schedule-container {
  height: 100%;
  overflow: hidden auto;
  padding: 4px;
  box-sizing: border-box;
}

.schedule-grid {
  position: relative;
  display: grid;
  /* 裁掉卡片横向进出的余量，窄屏仍可纵向滚动到晚课。 */
  overflow-x: clip;
  grid-template-columns: 44px repeat(var(--days), minmax(0, 1fr));
  grid-template-rows: 34px repeat(var(--rows), minmax(30px, 1fr));
  gap: 2px;
  height: 100%;
  font-variant-numeric: tabular-nums;
}

.header-cell, .time-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 2px;
  line-height: 1.1;
  border-radius: 5px;
  color: var(--text-main);
  font-size: 0.8125rem;
}

.header-cell {
  grid-row: 1;
  overflow: hidden;
  background: var(--glass-bg);
  font-weight: 700;
}

.header-cell time { position: relative; }
.week-date { display: block; }
.header-cell time, .time-cell span {
  font-weight: 500;
  font-size: 0.6875rem;
  opacity: 0.86;
  white-space: nowrap;
}

.time-cell {
  grid-column: 1;
  cursor: pointer;
  background: transparent;
  border: none;
  padding: 0;
  font-family: inherit;
}

.time-cell:hover, .time-cell:focus-visible, .time-cell:active {
  background: var(--glass-bg);
}

.time-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

[role="alert"] { color: light-dark(#ae2525, #ffaeae); }
.grid-column-bg {
  grid-row: 2 / -1;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid transparent;
  border-radius: 4px;
  pointer-events: none;
}

.is-today-column {
  background: rgba(255, 255, 255, 0.14);
  border-color: var(--glass-border);
}

.is-today-header {
  background: var(--primary-color);
  color: var(--on-primary, white);
}

.time-divider {
  grid-column: 1 / -1;
  pointer-events: none;
  margin-top: -2px;
  height: 1px;
  background: var(--text-main);
  opacity: 0.16;
}

.course-wrapper { overflow: hidden; z-index: 1; contain: layout paint; }

@media (prefers-reduced-motion: no-preference) {
  /* 和日期一起切换前景及底色，避免两种颜色在插值途中失去对比。 */
  .header-cell { transition: color 0s var(--week-handoff, 0s), background-color 0s var(--week-handoff, 0s); }
  .grid-column-bg { transition: background-color 160ms ease-out, border-color 160ms ease-out; }
}

@media (max-width: 400px) {
  .schedule-grid { grid-template-columns: 38px repeat(var(--days), minmax(0, 1fr)); }
  .header-cell time, .time-cell span { font-size: 0.625rem; }
}
</style>
