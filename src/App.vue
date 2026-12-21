<script setup lang="ts">
/** 课表窗口：周次、设备偏好与导入。临时查看周末只存在当前窗口。 */
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getVersion } from '@tauri-apps/api/app';
import { open as openFileDialog, ask, message } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import { readFile } from '@tauri-apps/plugin-fs';
import { check } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { currentWeek, firstMonday, isWeekend, localDate } from './calendar';
import ScheduleGrid from './components/ScheduleGrid.vue';
import AgentPrompt from './components/AgentPrompt.vue';
import { parseSchedule, prepareCourse, type ScheduledCourse } from './schedule';
import { useWeekNavigation } from './week-navigation';

const appWindow = getCurrentWindow();
const isMaximized = ref(false);
const isMobile = /android|iphone|ipad/i.test(navigator.userAgent);
const settings = useTemplateRef<HTMLDialogElement>('settings');
const settingsOpen = ref(false);
const isImporting = ref(false);
const isCheckingUpdate = ref(false);
const themes = {
  glass: '玻璃拟态', neon: '霓虹深渊', paper: '雅致纸白', dark: '暗夜模式',
  forest: '森之静谧', sunset: '落日余晖', minimal: '极简主义',
};

const TASKS_KEY = 'oh-my-schedule-data';
const THEME_KEY = 'oh-my-schedule-theme';
const DATE_KEY = 'oh-my-schedule-start-date';
const UPDATE_KEY = 'oh-my-schedule-auto-update';
const SUNDAY_KEY = 'oh-my-schedule-sunday-first';

// 课表只会整份替换，无需递归代理每条记录和周次区间。
const courses = shallowRef(loadCourses());
const currentTheme = ref(localStorage.getItem(THEME_KEY) || 'glass');
const autoUpdateEnabled = ref(localStorage.getItem(UPDATE_KEY) === 'true');
const sundayFirst = ref(localStorage.getItem(SUNDAY_KEY) !== 'false');
const today = ref(localDate(new Date()));
const weekendOverride = ref<boolean>();
const showWeekend = computed(() => weekendOverride.value ?? isWeekend(today.value));
const savedStart = localStorage.getItem(DATE_KEY);
const startSemDate = ref(firstMonday(savedStart && Number.isFinite(Date.parse(savedStart)) ? savedStart : today.value, sundayFirst.value));
const thisWeek = computed(() => Math.max(1, currentWeek(today.value, startSemDate.value, sundayFirst.value)));
const selectedWeek = ref(thisWeek.value);
const turnWeek = useWeekNavigation(selectedWeek, useTemplateRef<HTMLElement>('scheduleApp'));
let midnight: number;

watch(currentTheme, value => localStorage.setItem(THEME_KEY, value));
watch(autoUpdateEnabled, value => localStorage.setItem(UPDATE_KEY, String(value)));
watch(sundayFirst, value => localStorage.setItem(SUNDAY_KEY, String(value)));
watch(startSemDate, value => {
  localStorage.setItem(DATE_KEY, value);
  selectedWeek.value = thisWeek.value;
});
// 跨日或更改周首日时，只跟随当前周，不打断正在翻看别周的用户。
watch(thisWeek, (week, previous) => {
  if (selectedWeek.value === previous) selectedWeek.value = week;
});

onMounted(() => {
  // 即使用户未手动选择开学日，下一周重启也不能重新变成第一周。
  if (!savedStart) localStorage.setItem(DATE_KEY, startSemDate.value);
  refreshToday();
  document.addEventListener('visibilitychange', refreshToday);
  if (autoUpdateEnabled.value) checkForUpdates(true);
});
onUnmounted(() => {
  window.clearTimeout(midnight);
  document.removeEventListener('visibilitychange', refreshToday);
});

/** 本地午夜或从后台返回时更新日期，不轮询系统时钟。 */
function refreshToday(): void {
  window.clearTimeout(midnight);
  const now = new Date();
  today.value = localDate(now);
  midnight = window.setTimeout(refreshToday, now.setHours(24, 0, 0, 0) - Date.now() + 1);
}

/** 选择任意一天时对齐到该教学周的周一；清空输入不覆盖旧值。 */
function setStart(event: Event): void {
  const field = event.target as HTMLInputElement;
  if (field.value && field.validity.valid) startSemDate.value = firstMonday(field.value, sundayFirst.value);
  field.value = startSemDate.value;
}

/** 读取旧版课程时不改写原数据。 */
function loadCourses(): ScheduledCourse[] {
  const saved = localStorage.getItem(TASKS_KEY);
  if (!saved) return [];
  try {
    const data: unknown = JSON.parse(saved);
    if (!Array.isArray(data) || !data.every(c => c && typeof c.time === 'string' && typeof c.connection === 'string' && typeof c.name === 'string')) {
      throw new Error('本地课表格式不正确');
    }
    const invalid: string[] = [];
    const result: ScheduledCourse[] = [];
    for (const course of data) {
      const entry = prepareCourse(course, result.length);
      if (entry) result.push(entry);
      else invalid.push(course.name);
    }
    if (invalid.length) {
      void message(`有 ${invalid.length} 条旧记录无法定位：${invalid.join('、')}。原数据未改动，请核对节次和周次后重新导入。`, { kind: 'warning' });
    }
    return result;
  } catch (error) {
    console.error('无法读取本地课表', error);
    void message('无法读取本地课表，原数据未改动。请检查后重新导入。', { kind: 'error' });
    return [];
  }
}

/** 校验完整份 TXT 并持久化成功后才替换当前课表。 */
async function handleImport(): Promise<void> {
  try {
    isImporting.value = true;
    const path = await openFileDialog({ filters: [{ name: '课表文件', extensions: ['txt'] }] });
    if (!path) return;
    const bytes = await readFile(path);
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new Error('请先将课表另存为 UTF-8 编码的 TXT 文件。');
    }
    const next = parseSchedule(text);
    localStorage.setItem(TASKS_KEY, JSON.stringify(next.map(entry => entry.course)));
    courses.value = next;
    settings.value?.close();
  } catch (err) {
    await message(`${err instanceof Error ? err.message : err}\n原课表未改动。`, { title: '导入失败', kind: 'error' });
  } finally {
    isImporting.value = false;
  }
}

/** 首屏不创建设置表单，关闭后释放控件和提示词副本。 */
async function openSettings(): Promise<void> {
  settingsOpen.value = true;
  await nextTick();
  settings.value?.showModal();
}

/** 使用桌面窗口的实际状态判断最大化与还原。 */
async function toggleMaximize(): Promise<void> {
  const maximized = await appWindow.isMaximized();
  if (maximized) await appWindow.unmaximize();
  else await appWindow.maximize();
  isMaximized.value = !maximized;
}

/** 手机跳转到发布页，桌面沿用签名更新通道。 */
async function checkForUpdates(silent = false): Promise<void> {
  try {
    isCheckingUpdate.value = true;
    if (isMobile) {
      const current = await getVersion();
      const response = await fetch('https://api.github.com/repos/2bitbit/oh-my-class-schedule/releases/latest');
      if (!response.ok) throw new Error(`请求失败：${response.status}`);
      const data = await response.json();
      const latest = data.tag_name.replace(/^v/, '');
      if (latest !== current) {
        const yes = await ask(`发现新版本 v${latest}（当前 v${current}）\n\n${data.body || ''}\n\n安卓版需要手动下载更新。`, {
          title: '发现新版本', kind: 'info', okLabel: '前往下载', cancelLabel: '取消',
        });
        if (yes) await openUrl(data.html_url);
        return;
      }
    } else {
      const update = await check();
      if (update?.available) {
        const yes = await ask(`发现新版本 v${update.version}\n\n${update.body || ''}`, {
          title: 'Oh My Class Schedule 更新', kind: 'info', okLabel: '立即更新', cancelLabel: '稍后',
        });
        if (yes) {
          await update.downloadAndInstall();
          await relaunch();
        }
        return;
      }
    }
    if (!silent) await message('当前已是最新版本', { title: '检查更新', kind: 'info', okLabel: '确定' });
  } catch (error) {
    console.error('检查更新失败', error);
    if (!silent) await message(`检查更新失败：${error}`, { title: '检查更新', kind: 'error' });
  } finally {
    isCheckingUpdate.value = false;
  }
}
</script>

<template>
  <main ref="scheduleApp" class="app-container" :data-theme="currentTheme">
    <div v-if="!isMobile" class="custom-titlebar" data-tauri-drag-region>
      <button @click="appWindow.minimize()" title="最小化">
        <svg width="12" height="12" viewBox="0 0 12 12"><rect y="5" width="12" height="2" fill="currentColor" /></svg>
      </button>
      <button @click="toggleMaximize" :title="isMaximized ? '还原' : '最大化'">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect v-if="!isMaximized" x="1" y="1" width="10" height="10" />
          <path v-else d="M3 3V1h8v8H9M1 3h8v8H1z" />
        </svg>
      </button>
      <button @click="appWindow.close()" title="关闭">
        <svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" stroke-width="2" /></svg>
      </button>
    </div>

    <header class="app-header">
      <div class="logo-area">
        <h1><span class="desktop-title">Oh My Class Schedule</span><span class="mobile-title">OMCS</span></h1>
        <button type="button" class="weekend-btn" aria-label="临时显示无课的周末" :aria-pressed="showWeekend"
          :title="showWeekend ? '恢复自动折叠无课周末' : '临时显示无课的周末'" @click="weekendOverride = !showWeekend">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
            <path d="M2 12Q6 4.5 12 4.5T22 12Q18 19.5 12 19.5T2 12Z" />
            <circle cx="12" cy="12" r="3.2" />
            <path v-if="!showWeekend" d="M3 3L21 21" />
          </svg>
        </button>
      </div>
      <div class="week-controls">
        <button class="nav-btn" aria-label="上一周" :disabled="selectedWeek <= 1" @click="turnWeek(-1)">‹</button>
        <span role="status" aria-atomic="true" class="week-label"><span class="week-display">第 {{ selectedWeek }} 周</span></span>
        <button class="nav-btn" aria-label="下一周" @click="turnWeek(1)">›</button>
      </div>
      <button class="settings-btn-glass" @click="openSettings" title="设置" aria-label="设置">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2Z" />
        </svg>
      </button>
    </header>

    <dialog v-if="settingsOpen" ref="settings" aria-labelledby="settings-title" @click.self="settings?.close()" @close="settingsOpen = false">
      <div class="panel">
        <h2 id="settings-title">设置</h2>
        <label>主题风格
          <select v-model="currentTheme">
            <option v-for="(name, value) in themes" :key="value" :value="value">{{ name }}</option>
          </select>
        </label>
        <label>第一周的周一
          <input type="date" :value="startSemDate" min="0001-01-01" max="9999-12-31" required @change="setStart" />
        </label>
        <label class="setting-row">每周以周日开头<input type="checkbox" v-model="sundayFirst" /></label>
        <label class="setting-row">自动检查更新<input type="checkbox" v-model="autoUpdateEnabled" /></label>
        <button @click="checkForUpdates()" class="secondary-btn" :disabled="isCheckingUpdate">
          {{ isCheckingUpdate ? '检查中…' : '检查更新' }}
        </button>
        <hr />
        <AgentPrompt />
        <button @click="handleImport" class="import-btn" :disabled="isImporting">{{ isImporting ? '导入中…' : '导入课表文件' }}</button>
        <button class="close-btn" @click="settings?.close()">关闭</button>
      </div>
    </dialog>

    <div class="content-area">
      <div v-if="!courses.length" class="empty-state">
        <h2>导入你的课表</h2>
        <p>把提示词和原课表发给你的 Agent，<br />再导入它生成的 TXT 文件。</p>
        <AgentPrompt />
        <button @click="handleImport" class="import-btn" :disabled="isImporting">{{ isImporting ? '导入中…' : '导入课表文件' }}</button>
      </div>
      <ScheduleGrid v-else :courses="courses" :theme="currentTheme" :current-week="selectedWeek" :today="today"
        :start-date="startSemDate" :sunday-first="sundayFirst" :show-weekend="showWeekend" />
    </div>
  </main>
</template>

<style>
:root { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans SC', system-ui, sans-serif; }
body { margin: 0; overflow: hidden; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; border: 0; padding: 0; background: none; }
button:disabled { cursor: default; opacity: 0.5; }
:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
.app-container {
  --primary-color: #4f46e5;
  --bg-gradient: radial-gradient(circle at 10% 10%, #a5b4fc99, transparent 45%),
    radial-gradient(circle at 55% 48%, #67e8f98c, transparent 42%),
    radial-gradient(circle at 82% 94%, #f9a8d4a6, transparent 54%), linear-gradient(135deg, #e0c3fc, #8ec5fc);
  --text-main: #1e293b;
  --glass-bg: rgba(255, 255, 255, 0.55);
  --glass-border: rgba(255, 255, 255, 0.6);
  --panel: #fff;
  --action: var(--primary-color);
  display: flex;
  flex-direction: column;
  position: relative;
  isolation: isolate;
  height: 100vh;
  height: 100dvh;
  background: var(--bg-gradient);
  color: var(--text-main);
  color-scheme: light;
}
[data-theme='neon'], [data-theme='dark'], [data-theme='forest'] {
  color-scheme: dark;
  --panel: #20222b;
  --glass-border: rgba(255, 255, 255, 0.18);
  --on-primary: #10151d;
}
[data-theme='neon'] {
  --primary-color: #0ff;
  --bg-gradient: linear-gradient(#00ffff1a 1px, transparent 1px) 0 0 / 40px 40px,
    linear-gradient(90deg, #00ffff1a 1px, transparent 1px) 0 0 / 40px 40px,
    linear-gradient(135deg, #0f0c29, #302b63, #24243e);
  --text-main: #fff;
  --glass-bg: rgba(10, 10, 20, 0.65);
}
[data-theme='paper'] {
  --primary-color: #444;
  --bg-gradient: #f7f5f0;
  --text-main: #333;
  --glass-bg: rgba(255, 255, 255, 0.95);
  --glass-border: #dedbd4;
}
[data-theme='dark'] {
  --primary-color: #bb86fc;
  --bg-gradient: #121212;
  --text-main: #e0e0e0;
  --glass-bg: rgba(35, 35, 35, 0.85);
}
[data-theme='forest'] {
  --primary-color: #2e7d32;
  --on-primary: white;
  --action: #85e292;
  --panel: #163524;
  --bg-gradient: linear-gradient(135deg, #2b580c, #639a67);
  --text-main: #f1f8e9;
  --glass-bg: rgba(20, 50, 20, 0.6);
}
[data-theme='sunset'] {
  --primary-color: #c34a19;
  --bg-gradient: linear-gradient(135deg, #ffecd2, #fcb69f);
  --text-main: #5d4037;
  --glass-bg: rgba(255, 255, 255, 0.6);
  --glass-border: #ffccbc;
}
[data-theme='minimal'] {
  --primary-color: #000;
  --bg-gradient: #fff;
  --text-main: #000;
  --glass-bg: #fff;
  --glass-border: #eaeaea;
}

.custom-titlebar { display: flex; justify-content: flex-end; background: rgba(0, 0, 0, 0.15); padding: 0 8px; user-select: none; }
.custom-titlebar button { width: 46px; height: 32px; }
.custom-titlebar button:hover { background: #8080804d; }
.custom-titlebar button:last-child:hover { background: #e81123; color: white; }
.app-header {
  margin-top: env(safe-area-inset-top);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  column-gap: 16px;
  align-items: center;
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.12);
  border-bottom: 1px solid var(--glass-border);
}
.logo-area, .week-controls { display: flex; align-items: center; gap: 4px; }
h1 { margin: 0; font-size: 1.35rem; background: linear-gradient(90deg, #6366f1, #ec4899); background-clip: text; -webkit-background-clip: text; color: transparent; }
.mobile-title { display: none; }
.week-controls, .settings-btn-glass, .weekend-btn[aria-pressed='true'] {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}
.week-controls { width: clamp(150px, 30vw, 600px); justify-content: space-between; border-radius: 20px; }
.week-label { position: relative; font-weight: 700; white-space: nowrap; user-select: none; font-variant-numeric: tabular-nums; }
.week-display { display: block; }
.weekend-btn, .nav-btn, .settings-btn-glass { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; }
.weekend-btn { width: 28px; height: 28px; border-radius: 8px; }
.settings-btn-glass { justify-self: end; }
.weekend-btn[aria-pressed='true'] { color: var(--action); }
.nav-btn { font-size: 1.5rem; line-height: 1; border-radius: 50%; }
.nav-btn:not(:disabled):active { background-color: var(--glass-bg); color: var(--action); }
.app-header button:not(:disabled):hover, .secondary-btn:hover, .close-btn:hover { background-color: rgba(128, 128, 160, 0.16); }
.content-area { flex: 1; min-height: 0; overflow: auto; padding-bottom: env(safe-area-inset-bottom); }
.empty-state { min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; }
.empty-state h2 { margin: 0; font-size: 1.65rem; }
.empty-state p { margin: 0 0 8px; line-height: 1.6; }
.empty-state button { width: 210px; }
.empty-state .secondary-btn { background: var(--glass-bg); color: var(--text-main); border-color: var(--glass-border); }

/* 设置和时间编辑统一使用系统弹窗，复用主题和操作按钮。 */
dialog {
  width: min(360px, calc(100vw - 32px));
  max-height: calc(100% - 32px);
  border: 0;
  border-radius: 18px;
  padding: 0;
  color: var(--text-main);
  background: var(--panel);
  box-shadow: 0 16px 42px rgba(0, 0, 0, 0.18);
  overscroll-behavior: contain;
}
dialog::backdrop { background: rgba(13, 17, 30, 0.46); backdrop-filter: blur(4px); }
.panel { display: flex; flex-direction: column; gap: 12px; padding: 22px; font-size: 0.9375rem; }
.panel h2 { font-size: 1.25rem; margin: 0 0 4px; }
.panel hr { width: 100%; border: 0; border-top: 1px solid #8885; margin: 2px 0; }
.panel select, .panel input:not([type='checkbox']) {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 6px 8px;
  margin-top: 5px;
  min-height: 38px;
  box-sizing: border-box;
  border: 1px solid #8888;
  border-radius: 7px;
  background: var(--panel);
}
.setting-row { display: flex; align-items: center; justify-content: space-between; min-height: 30px; cursor: pointer; }
.setting-row input { margin: 0; width: 20px; height: 20px; cursor: pointer; accent-color: var(--action); }
.secondary-btn, .close-btn, .import-btn { font-size: 0.9375rem; padding: 9px; min-height: 40px; border-radius: 8px; font-weight: 500; }
.secondary-btn { border: 1px solid currentColor; color: var(--action); }
.import-btn { color: var(--on-primary, white); background: var(--primary-color); }
.import-btn:not(:disabled):hover { filter: brightness(0.92); }
.close-btn { background: #8881; }
@media (max-width: 860px) {
  .desktop-title { display: none; }
  .mobile-title { display: inline; }
  h1 { font-size: 1.1rem; }
}
@media (max-width: 400px) {
  .app-header { padding: 6px; }
  .logo-area { gap: 2px; }
  .week-controls { width: 138px; gap: 0; }
  .week-label { font-size: 0.9375rem; }
  .nav-btn { width: 32px; }
  .panel { padding: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
</style>
