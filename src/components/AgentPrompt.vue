<script setup lang="ts">
/** 只复制本地内置的格式要求，不读取剪贴板或上传课表。 */
import { onUnmounted, ref, useTemplateRef } from 'vue';
import prompt from '../../docs/Agent提示词.txt?raw';

const copied = ref(false);
const manual = useTemplateRef<HTMLDialogElement>('manual');
const field = useTemplateRef<HTMLTextAreaElement>('field');
let reset: number;

/** WebView 未开放剪贴板时提供可全选的原文。 */
async function copyPrompt(): Promise<void> {
  window.clearTimeout(reset);
  copied.value = false;
  try {
    await navigator.clipboard.writeText(prompt);
    copied.value = true;
    reset = window.setTimeout(() => { copied.value = false; }, 2500);
  } catch {
    manual.value?.showModal();
    if (field.value) {
      field.value.value = prompt;
      field.value.select();
    }
  }
}

onUnmounted(() => window.clearTimeout(reset));
</script>

<template>
  <button type="button" class="secondary-btn" @click="copyPrompt" aria-live="polite">
    {{ copied ? '提示词已复制' : '复制 Agent 提示词' }}
  </button>
  <dialog ref="manual" aria-label="手动复制提示词" @click.self="manual?.close()">
    <div class="panel">
      <h2>请手动复制提示词</h2>
      <span>设备未允许自动复制，请复制下方文字。</span>
      <textarea ref="field" aria-label="Agent 提示词" rows="9" readonly></textarea>
      <button class="close-btn" type="button" @click="manual?.close()">关闭</button>
    </div>
  </dialog>
</template>

<style scoped>
textarea { font: inherit; line-height: 1.5; padding: 8px; resize: none; border-radius: 6px; }
</style>
