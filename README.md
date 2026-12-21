# <div align="center"><img src="./docs/README/logo.svg" height="60" align="top">  </div>
<div align="center">
  ✨🌈💫 **跨 平 台 大 学 课 表** 💫🌈✨<br>
  <sub>🪟 Windows · 🍎 macOS · 🐧 Linux · 🤖 Android</sub>
  <br><br>
    <a href="https://github.com/2bitbit/oh-my-class-schedule/stargazers" style="text-decoration: none;">
      <img src="https://img.shields.io/github/stars/2bitbit/oh-my-class-schedule?style=flat-square&color=fbbf24" alt="Stars" />
    </a>
    <a href="https://github.com/2bitbit/oh-my-class-schedule/issues" style="text-decoration: none;">
      <img src="https://img.shields.io/github/issues/2bitbit/oh-my-class-schedule?style=flat-square&color=ef4444" alt="Issues" />
    </a>
  <img src="https://img.shields.io/badge/Built%20with-Tauri%20v2-blue?style=flat-square&logo=tauri" alt="Tauri" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="License" />
</div>

## 🤓 送给广大学牲 -- 这是什么
这是一个追求 **极致用户体验** 与 **无感智能适配** 的简洁的跨平台课程表应用。你每天都要查看无数次的工具，值得被我们精心雕琢。

***2026***，<img src="./docs/README/logo.svg" height="22" align="top"> 震撼来袭！！！：
- 专为 ***翘课*** 生定制！厌倦了校方课表（如HNU微生活）突然把你精心自定义的课程的显示优先级排在原课程之后？<br>大胆说NO，让ta滚犊子！

- 专为 ***简洁*** 党定制！厌倦了校方课表（如HNU微生活）没法删掉水灵灵的课，眼不见心不烦？<br>大胆说NO，让ta滚犊子！

- 专为 ***速通*** 哥定制！厌倦了校方课表（如HNU微生活）打开慢吞吞，每次登录还得手动清空缓存才显示课表？<br>大胆说NO，让ta滚犊子！

- 专为 ***颜值*** 党定制！厌倦了校方课表（如HNU微生活）样式古板单一不走心？<br>大胆说NO，让ta滚犊子！  <!-- 没抄 apple -->


<table align="center">
  <tr>
    <td width="50%" align="center">
      <b>演示1</b><br>
      <video src="https://github.com/user-attachments/assets/8f37bd42-f3a0-4586-9ba4-e5ebb79668d6" width="100%" autoplay loop muted playsinline></video>
    </td>
    <td width="50%" align="center">
      <b>演示2</b><br>
      <video src="https://github.com/user-attachments/assets/469ebe92-db29-42cf-9de5-aafdacb90606" width="100%" autoplay loop muted playsinline></video>
    </td>
  </tr>
</table>

## ✨ 眼前一亮的细节

### 1. 🧠 懂你的智能网格
- **今日高亮**: 只有在当前查看的周次确实是“今天”所在的周时，当天的列才会亮起。
- **周末显示**：周六、周日默认展开，没课也能看到今天。工作日默认折叠无课的周末。所查看的周末只要有一天有课，两列就始终显示。
- **极简表头**: 摒弃了冗余的“星期几”，我们采用了极简的“一、二、...、日”单字表头，清爽干练，不油腻。

### 2. 🎨 惊艳的视觉呈现
- **多种风格**: 除了默认的玻璃拟态，我们还提供了多种预设主题，满足你的个性化需求和视觉舒适。
- **全屏沉浸**: 无论是在 Windows 桌面还是 Android 手机，应用都会占满显示窗口。每一寸屏幕都被完美利用，不存在欲求不满的像素点。

### 3. ⚡ 纯粹的技术架构
- **Rust 后端**: 快就完事了。稳就完事了。占用小又省电，用它就完事了！
- **Web 前端**: Vue 3 + TypeScript + WebView，带来丝滑又高级，美丽又动人的交互体验。
- **自动化**: 使用工作流构建并发布应用。

<a name="usage"></a>

## 📖 如何使用
### 第 1 步：安装 <img src="./docs/README/logo.svg" height="24" align="top">
- Windows、Linux、Android、macOS请点击 [这里](https://github.com/2bitbit/oh-my-class-schedule/releases/latest) 下载后安装。（macOS的安装方法请自行必应搜索或者问大模型）
- 不支持 IOS <!-- WHAT A SHAME -->

### 第 2 步：导入课表
**用自己的 Agent 转换表格或截图：**

1. 在应用的空课表页或设置中，点击 **复制 Agent 提示词**。也可以从仓库打开 [Agent 提示词](docs/Agent提示词.txt)。
2. 把提示词和原始课表一起发给自己的 Agent。核对它整理的周次、星期和节次，再将结果保存成 UTF-8 编码的 `.txt` 文件。
3. 回到应用，在空课表页或设置中点击 **导入课表文件**，选择保存的 `.txt` 文件。

**不使用 Agent：** 按 [课表 TXT 参考格式](docs/参考格式.txt) 手动填写，再导入。课表支持第 1–12 节、指定周次和星期日。同一门课有多个时段时分开填写；单双周写成实际周次。

旧的按学校转换网页和学校适配器已移除。表格和截图先转成 TXT，再导入应用。

### 第 3 步：核对日期和上课时间

- **翻周：** 用左右箭头查看上周和下周。中间的周次只显示当前查看的周数；需要设置时，请点右上角齿轮。
- **周日归属：** 在设置中按学校的周次规则选择。默认第 1 周的周日是第 1 周周一的前一天；关闭此设置后，是第 1 周周一的后六天。
- **临时切换周末显示：** 点击顶部标题右侧的小眼睛。手动选择只在本次运行有效，重启按当天恢复默认。
- **节次时间：** 要修改第 1–2 节的时间，点击 `1` 下方的 `8:00-` 或 `2` 下方的 `-9:40`，两处都可以修改这一对时间。

## 🤝 如何贡献 (Contributing)
欢迎提交 Issue 或 PR，改进导入格式、Agent 提示词或应用体验。请使用虚构课表复现问题，不要上传含个人信息的原始课表。

---

## 🤑 赞赏 💰💴🧧💸👛🪙
<img src="./docs/README/求求了给点叭.png" width=46%><img src="./docs/README/求求了求求了.png" width=44%>
<!-- 我才不愿意让你看到我这副低声下气的样子呢，哼唧唧。 -->
<!-- 怎么也飞不出，花花的世界，原来我是一只，🦋大的学牲 -->

<div align="center">
<img src="./docs/README//中国课表，香飘世界！.svg">
</div>
<!-- 不要怼我什么逻辑诡辩了，求求了给点叭，点点星星叭，求求了求求了 -->
<div align="center" style="font-size: 12px;">
  希望 <img src="./docs/README//logo.svg" height="20" align="top"> 能成为您大学生活中洋洋得意的小确幸。
</div>
