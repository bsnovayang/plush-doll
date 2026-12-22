# 絨毛娃娃模擬器

可以捏、拉、戳、撫毛、壓扁和往下丟的絨毛娃娃，用瀏覽器就能玩。

## 怎麼玩

下載 `index.html`，雙擊用 Chrome 或 Edge 打開。不用安裝，也不用網路。

- **按住娃娃拖曳**：捏起來拉、拎著晃
- **撫毛、戳**：先在左邊選單切換，再對娃娃操作
- **拖曳背景**：轉視角；滾輪拉近
- 畫面停住幾秒，陰影和絨毛會變得更細緻

建議用電腦開，手機會比較慢。

## 自己修改

原始碼在 `src/`。改完在專案資料夾執行（需要 Python 3）：

```
python src/build.py
```

就會重新產生 `index.html`。

如果改的是娃娃的形狀（`src/doll.js`、`src/geo.js`），要先用 Node.js 重新計算網格，再執行上面的指令：

```
node src/bake.mjs
```

## 使用的套件

[three.js](https://threejs.org) 與 [meshoptimizer](https://github.com/zeux/meshoptimizer)，都是 MIT 授權，授權條款在 `vendor/`。

這是依照玩偶照片做的非官方技術演示，角色與玩偶設計屬於原權利人。
