# JSON Navigator (json-nav)

一个功能强大的终端 JSON 浏览工具，支持树形折叠、Vim 风格导航、搜索和过滤。

## ✨ 功能特性

### 1. 🌲 树形折叠展示
- 以可折叠树形结构展示 JSON
- 键和值彩色区分显示
- 清晰的类型标识（obj/arr/str/num/bool/null）
- 虚拟滚动支持，流畅处理大型文件

### 2. ⌨️ Vim 风格键盘导航
- `j` / `↓` - 向下移动
- `k` / `↑` - 向上移动
- `h` / `←` - 回到父节点
- `l` / `→` / `Enter` - 展开 / 进入子节点
- `Space` - 折叠/展开切换
- `g` - 跳转到顶部
- `G` - 跳转到底部
- `Ctrl+d` / `PageDown` - 向下翻页
- `Ctrl+u` / `PageUp` - 向上翻页
- `z` - 折叠其他分支
- `Z` - 折叠全部
- `E` - 展开全部
- `n` / `N` - 搜索结果上一个/下一个
- `q` / `Esc` - 退出
- `?` - 显示帮助

### 3. 🔍 路径搜索
- 按 `/` 进入搜索模式
- 支持普通文本搜索（键、值、路径匹配）
- 支持 JSON 路径表达式查询（以 `$`、`.` 或 `[` 开头）
  - `$.products` - 选择 products 节点
  - `.price` - 匹配所有 price 字段
  - `[0]` - 选择数组第一个元素
  - `$.*.name` - 通配符匹配
- 搜索结果高亮显示
- 支持 `n`/`N` 跳转上一个/下一个结果

### 4. 🎯 筛选过滤
- 按 `f` / `F` 进入过滤模式
- 支持按值类型过滤（object/array/string/number/boolean/null）
- 支持按键名正则模式过滤
- 支持按值正则模式过滤
- 支持按数值范围过滤（最小值/最大值）
- Tab 键切换字段，Space 选择类型

### 5. 📤 局部导出
- 按 `e` / `E` 导出当前节点子树
- 导出为格式化的 JSON 文件
- 自动生成基于路径的文件名
- 确认后导出到当前工作目录

### 6. 📊 统计信息
- 按 `s` / `S` 显示统计面板
- 文件大小、总节点数
- 最大深度、最大数组长度、最大对象键数
- 各类型数量分布统计

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 构建项目

```bash
npm run build
```

### 运行示例

```bash
# 使用示例文件
npm run dev

# 使用大型示例文件 (需要先生成)
npm run demo

# 指定文件路径
npm start -- path/to/your/file.json
```

### 生成大型测试文件

```bash
# 生成默认 20MB 的 JSON 文件
node scripts/generate-large-json.js

# 生成指定大小 (例如 50MB)
node scripts/generate-large-json.js 50

# 然后运行
npm run large-demo
```

### 全局安装 (可选)

```bash
npm link
json-nav path/to/file.json
```

## 📁 项目结构

```
lym-00014/
├── src/
│   ├── components/
│   │   ├── App.tsx          # 主应用组件
│   │   ├── TreeNode.tsx     # 树形节点渲染
│   │   ├── StatsPanel.tsx   # 统计面板
│   │   ├── HelpPanel.tsx    # 帮助面板
│   │   ├── StatusBar.tsx    # 状态栏
│   │   ├── SearchBar.tsx    # 搜索栏
│   │   └── FilterPanel.tsx  # 过滤面板
│   ├── types.ts             # 类型定义
│   ├── jsonParser.ts        # JSON 解析和树结构
│   ├── search.ts            # 搜索和过滤逻辑
│   ├── keyboard.ts          # 键盘导航处理
│   ├── export.ts            # 导出功能
│   └── index.ts             # 程序入口
├── examples/
│   ├── sample.json          # 示例 JSON 文件
│   └── large-sample.json    # 大型示例 (需生成)
├── scripts/
│   └── generate-large-json.js  # 大型文件生成器
├── package.json
├── tsconfig.json
└── README.md
```

## 💡 使用技巧

1. **快速定位**: 使用 JSON 路径表达式可以精确定位深层节点，例如 `$.company.products[0].features`

2. **类型过滤**: 当你只想看字符串类型的值时，在过滤模式中只选择 string 类型

3. **查看结构**: 打开文件后按 `Z` 折叠全部，然后逐层展开浏览结构

4. **数据探索**: 先看统计信息 (`s`) 了解数据规模，再有针对性地浏览

5. **性能优化**: 浏览数十 MB 文件时，保持节点折叠状态可以获得最佳性能

## 🛠 技术栈

- **TypeScript** - 类型安全
- **React** + **Ink** - 终端 UI 框架
- **Chalk** - 终端颜色
- **Node.js** - 运行时

## 📝 快捷键速查表

| 按键 | 功能 |
|------|------|
| `j` / `↓` | 向下移动 |
| `k` / `↑` | 向上移动 |
| `h` / `←` | 回到父节点 |
| `l` / `→` / `Enter` | 展开 / 进入子节点 |
| `Space` | 切换折叠 |
| `g` / `G` | 跳转到首/末 |
| `/` | 搜索模式 |
| `f` / `F` | 过滤模式 |
| `s` / `S` | 统计面板 |
| `e` / `E` | 导出子树 |
| `z` | 折叠其他分支 |
| `Z` | 折叠全部 |
| `E` | 展开全部 |
| `?` | 帮助 |
| `q` / `Esc` | 退出 |

## 📄 License

MIT
