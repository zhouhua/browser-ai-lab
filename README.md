# Browser AI Lab

在支持 WebGPU 的浏览器中运行模型。默认页是文本对话，另有向量比较、文生图、图像编辑、超分、视觉理解、图像处理、视频、音乐、语音识别和语音合成。静态站点无需推理后端。

## 本地运行

使用 Node.js 24 和 pnpm 10.33.4。先安装依赖，再启动开发服务器。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

在 localhost 或 HTTPS 上打开页面。选择「选择模型」，从在线列表加载，或授权浏览器读取与该能力匹配的模型目录。目录需保留模型仓库的路径和文件名，包括配置、分词器、权重和所需辅助文件。文件选择器不支持持久授权时，刷新后需要重选。

在线模式从 Hugging Face 下载文件，部分模型需要数 GB 内存。文本生成在模块 Worker 中执行。输入和历史由浏览器处理，历史、附件、目录授权与模型缓存按站点来源隔离。清除站点数据可能同时删除会话和缓存。模型文件及音色可能随上游 main 更新，锁文件只锁定应用依赖。

## 语音与下载

语音识别可上传音频、录完后试听，或在 Whisper 和 Moonshine 就绪后边录边转。录音需要 localhost 或 HTTPS 和麦克风权限。转写在浏览器中按语音停顿分段，约每三秒更新一次草稿，实际延迟取决于设备。四段 [FLEURS 语音示例](src/core/samples/credits.txt) 随核心源码打包。语音合成提供独立的音色、朗读语言和示例文本选择。切换语言只替换未修改的示例。

下载中的模型可单独停止，已完成的文件保留。选择删除会先停止该任务，再清理本地缓存。

## 验证和静态输出

```sh
pnpm verify
pnpm preview --host 127.0.0.1 --port 4388
pnpm browser
pnpm exec astro preview stop
```

verify 运行 ESLint（含 UI）、Astro 类型检查、Vitest 和静态构建。browser 需要本机 Chrome 和上述预览服务，检查 11 个路由、窄屏、主题、语言、源码链接和六张图。可用 WebGPU 时还会启动文本 Worker 并模拟模型站返回 404，不会下载聊天权重。真实推理可打开 /vector，选择 MiniLM，输入 cat 与 dog，运行后刷新带 ?chat= 的地址核对历史。

将 dist 作为站点根目录，服务器需支持目录首页，并为 .wasm 和 .mjs 返回正确的 MIME 类型。运行时按需加载，构建可能提示较大的 JavaScript 分块。不支持 WebGPU 的设备不能执行完整推理。不同设备、模型访问条件和显存可能影响加载结果。

## 单向同步到其他宿主

只从已审核的固定提交导出 src/core，记录提交 SHA 和该目录的 Git tree ID。宿主独立维护路由、配置、样图和发布流程。例子中的 REV 应为完整提交 SHA。

```sh
git rev-parse "$REV:src/core"
git archive --format=tar "$REV:src/core" > core.tar
```

在宿主的空暂存目录校验归档后再同步。测试与源码同目录，使用宿主路径时可参考 tests/host.test.ts，根路径测试按独立版执行。不要把宿主改动反向覆盖本仓。

- 保持 core 与 host 目录相邻。host/config.ts 导出 basePath、projectsHref、repository。嵌入项目时可设为 /projects/ai-lab、/projects 和本仓公开 URL。独立页使用 /，省略返回链接。
- host/i18n.ts 默认导出已初始化的 react-i18next 实例，支持 zh 与 en。host/useColorMode.ts 默认导出返回 [theme, changeTheme] 的 Hook，支持 light 和 dark。
- 以 client:only="react" 挂载 core/_index.tsx 的默认导出。传入 capability 和可选 photos。core/_catalog.ts 的 CAPABILITY_SLUGS 与 DEFAULT_CAPABILITY 决定静态路径。默认 text-generation 使用基路径，其他能力各用一个子路径。
- photos 遵循 core/_modes.ts 的 SamplePhotos，字段为 horse、meerkat、street、sunrise、sunrise2、train，值为可由浏览器读取的图片 URL。示例见 src/samples.ts。
- 参照 astro.config.mjs、src/env.d.ts 和 src/styles/global.css 配置 React、TypeScript、Tailwind 4、主题变量及 ES Worker。保持 ONNX Runtime 与 Transformers.js 依赖版本一致，打包同源 WASM 和模块文件。沿用 ai-lab: 存储前缀和 ?chat= 参数。

来源与授权状态见 [SOURCES.md](SOURCES.md)。
