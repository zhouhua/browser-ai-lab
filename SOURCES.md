# 来源与第三方声明

本项目源自项目所有者提供的浏览器 AI 实验室。只提取了经摘要核对的实现、测试和所需 UI。没有导入原站内容、照片、历史、部署配置或模型文件。项目所有者尚未为自有代码和插画选择许可证。下列第三方许可各自适用于对应材料。

## 源码

独立版首次发布时在 src/core 保留了原有 20 个实现文件与 10 个测试，调整了路径、宿主接口、模型加载和测试。对这些文件的署名、注释、URL 和导入检查未发现另附的第三方源码声明。模型 ID、API 调用及依赖包单独列示。交接快照没有逐行历史，无法由此证明所有实现的最早出处。

src/host、静态路由、主题、独立验证脚本与六张 WebP 为本次独立工程制作。public/samples 的马、狐獴、街景、两幅湖上日出和列车均由几何图形编程绘制，街景招牌用本机 Arial 栅格化，未分发字体。src/core/utils.ts 使用 clsx 和 tailwind-merge 组合类名，采用 [shadcn/ui 的 cn 惯用写法](https://ui.shadcn.com/docs/installation/manual)，一并保留其声明。

后续版本加入了音频播放器、录音与分段转写、多语种合成示例及模型下载管理。语音识别预设来自 [Google FLEURS](https://huggingface.co/datasets/google/fleurs) 的普通话及英语开发集，按照 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。四段录音经响度调整并转换为 16 kHz 单声道 MP3，原始文件编号见 [署名清单](src/core/samples/credits.txt)。不含用户录音或会话数据。

### src/core/ui 逐项对照

以下为可复核的对应版本。快照没有记录原安装命令或确切生成版本。各项适配均保留 **Copyright (c) 2023 shadcn** 和 [MIT 许可全文](public/notices/shadcn-MIT.txt)。两个上游版本的 LICENSE.md 对应同一 Git blob `fad4d887a681dd49233e5ed01ee2c7a1513089a0`。

- [Radix 模板](https://github.com/shadcn-ui/ui/tree/b37b8de86abf8da35698ac8a0249118959330ed6/apps/v4/registry/bases/radix/ui) 对照官方生成注册表，表中链接为可变的 Nova 样式输出。部分样式也与 Vega 一致。
- [经典 default 组件](https://github.com/shadcn-ui/ui/tree/87e099a3d7bbbf95d4c3b6de44c872ede9ff9520/apps/www/registry/default/ui) 对照固定提交的 TSX。

| 文件 | 对照来源 | 本地实现与差异 |
| --- | --- | --- |
| attachment.tsx | [Radix attachment](https://ui.shadcn.com/r/styles/radix-nova/attachment.json) | 改用本地 Button、cn 和独立 Slot 包，调整图标按钮尺寸 |
| bubble.tsx | [Radix bubble](https://ui.shadcn.com/r/styles/radix-nova/bubble.json) | cn 路径、Slot 导入和调用适配 |
| marker.tsx | [Radix marker](https://ui.shadcn.com/r/styles/radix-nova/marker.json) | cn 路径、Slot 导入和调用适配 |
| message.tsx | [Radix message](https://ui.shadcn.com/r/styles/radix-nova/message.json) | 替换 cn 路径 |
| input-group.tsx | [Radix input-group](https://ui.shadcn.com/r/styles/radix-nova/input-group.json) | 调整纵向布局、焦点选择和文本区 ref 转发 |
| textarea.tsx | [Radix textarea](https://ui.shadcn.com/r/styles/radix-nova/textarea.json) | 适配 React 18 forwardRef 与本地样式 |
| button.tsx | [default button](https://github.com/shadcn-ui/ui/blob/87e099a3d7bbbf95d4c3b6de44c872ede9ff9520/apps/www/registry/default/ui/button.tsx) | 替换 cn 路径 |
| input.tsx | [default input](https://github.com/shadcn-ui/ui/blob/87e099a3d7bbbf95d4c3b6de44c872ede9ff9520/apps/www/registry/default/ui/input.tsx) | 改用 React.ComponentProps 和响应式字号 |
| select.tsx | [default select](https://github.com/shadcn-ui/ui/blob/87e099a3d7bbbf95d4c3b6de44c872ede9ff9520/apps/www/registry/default/ui/select.tsx) | 沿用宿主此前安装的 Radix Select，替换 cn 导入路径 |
| popover.tsx | [default popover](https://github.com/shadcn-ui/ui/blob/87e099a3d7bbbf95d4c3b6de44c872ede9ff9520/apps/www/registry/default/ui/popover.tsx) | 去掉客户端指令，替换 cn 路径 |
| message-scroller.tsx | 独立版 React 18 重写 | 保留原调用接口，以 Context、ResizeObserver 和浏览器滚动 API 实现，未打包 @shadcn/react。使用上述 Button |

## 分发与依赖

源代码仓保存依赖声明与锁文件，静态构建会包含编译后的前端库、图标、Worker、ONNX Runtime 模块和 WASM。public/notices 会原样进入 dist/notices。同步核心到其他宿主时需一并保留适用的声明。

- [直接依赖的许可与署名](public/notices/dependencies.txt) 逐包收录安装包内的许可文件和精确版本。涵盖 MIT 的 Astro、React、Radix 等，Apache-2.0 的 Transformers.js、Diffusers.js、class-variance-authority，及 Lucide 的 ISC 与 Feather 图标 MIT 声明。未发现这些直接包根目录另附 NOTICE 文件。
- onnxruntime-web 的 npm 包未附根目录许可文本。按包内 __commit.txt 指向的 [Microsoft 上游版本](https://github.com/microsoft/onnxruntime/tree/8d85527a010e294a26b274749f74294b2a32cec5) 补入 [MIT](public/notices/onnxruntime-MIT.txt) 与完整 [ThirdPartyNotices](public/notices/onnxruntime-ThirdPartyNotices.txt)。该清单覆盖整个上游项目，其中部分组件可能未进入浏览器构建。
- 这些文件没有逐一映射所有传递依赖到最终分块。另行分发打包文件或更新依赖时，应对相应产物复核。构建工具与本机测试依赖不随源代码仓分发。

## 模型、转换与音色

[逐仓核对表](MODEL-SOURCES.md) 记录 59 个模型仓、一个可选 LoRA 仓和一个音色数据集。代码提供标识和加载逻辑，用户选择在线模型或恢复上次选择时浏览器可向上游下载。源代码和 dist 不分发权重、音色、模型卡或生成样本。另行镜像、预缓存发布或商业部署时，应先核准具体文件、转换版本、基础模型和用途。转换仓能下载、标签宽松或缺失，都不能替代完整授权。

- **非商业与用途限制**。DreamLite-mobile、NLLB distilled 600M 与 Depth Anything V2 Base 标注 CC BY-NC 4.0，Small 版本另列。SD-Turbo 转换仓标注 Stability AI 非商业许可。[BRIA RMBG](https://huggingface.co/briaai/RMBG-1.4) 的商业使用需另行安排。SegFormer 还应核对 [NVIDIA 原许可](https://github.com/NVlabs/SegFormer/blob/master/LICENSE)。
- **专用条款**。Qwen-Image 2.1 两个 GGUF 版本指向 Qwen Research。FLUX Klein 转换仓采用 FLUX Kommunity，需核对用途限制与商业例外。FastVLM、DINOv3、Gemma、Llama、Tiny-SD 和 Supertonic 各有专门条款。部分基础模型有访问审批，转换仓未设门槛不表示上游要求消失。Ultravox 的 Llama 衍生关系也需复核。
- **证据缺口**。Qwen3 文本 ONNX 的模型卡指向 Apache-2.0 基座，但转换仓未填写独立许可。Qwen3-VL、SDXS、部分 Xenova 转换与可选 CausVid LoRA 的元数据不完整。Dreamshaper 转换仓的 MIT 声明未说明底层权重的完整授权链。未确认这些文件可再分发。
- **音色**。Kokoro 引用 zf_001、zm_009、af_maple，转换仓标注 Apache-2.0。Supertonic 引用 F1、M1、F2、M2，模型卡明确区分示例代码 MIT 和模型 OpenRAIL-M。SpeechT5 另取 [speaker_embeddings.bin](https://huggingface.co/datasets/Xenova/transformers.js-docs)，数据集许可字段缺失。未单独确认说话人授权、声音使用或音色文件转授权范围，不随项目提供这些素材。
