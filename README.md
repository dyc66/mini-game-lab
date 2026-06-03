# Mini Platformer

一个用 Node.js 启动、HTML Canvas 渲染的横版跳跃小游戏。原来的 Python/Pygame 单文件实现已经迁移为 Node 静态服务加浏览器端 JavaScript 游戏逻辑。

## 运行

```powershell
npm start
```

启动后打开：

```text
http://127.0.0.1:3000
```

## 操作

- `A/D` 或方向键左右移动
- `Space`、`W` 或上方向键跳跃
- 踩到敌人头顶可以消灭敌人
- 收集金币，抵达右侧旗帜通关
- `R` 重新开始
- `Esc` 松开当前按键状态

## 文件

- `server.js`：Node 静态文件服务器
- `public/index.html`：游戏页面入口
- `public/game.js`：Canvas 游戏逻辑
- `public/styles.css`：页面和 HUD 样式
