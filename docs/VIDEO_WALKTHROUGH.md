# 视频讲解脚本（目标 16–18 分钟）

> 录制前：用 VS Code 打开 `bth012-a1` 项目，关闭通知和与作业无关的窗口；
> 放大编辑器字体（约 16–18px），终端字体也要能看清。视频要求先讲测试，
> 再切到对应实现，所以下面的顺序不要打乱。不要逐字念稿，理解后用自己话讲。

## 0:00–1:15 开场：目标和项目结构

**画面**：VS Code 资源管理器，展开 `src/` 和 `test/`。

讲解要点：

- 作业是一个基于 Node.js `readline` 的文本购物车。
- 功能：列出商品、按 ID 和数量加入购物车、查看总价、结账扣库存、退出。
- 我先把业务逻辑和终端交互分开：
  - `src/shop.js`：购物车、库存、结账，完全不依赖 `readline`。
  - `src/cli.js`：命令解析和循环。
  - `src/index.js`：组装应用。
  - `test/`：Vitest 测试。
- 我是测试先行：先写测试，第一次运行因为模块不存在而失败，然后实现代码。

可打开 [README](../README.md) 的 Commands 和 Assumptions 快速带过。

## 1:15–7:45 第一部分：测试代码

> 这一部分约 6 分半。每讲一个测试都说清楚三件事：
> 1）场景是什么；2）Arrange / Act / Assert 分别是什么；3）为什么这个边界重要。

### 1:15–2:00 `test/products.test.js`

打开文件：

- 验证默认商品至少有 3 个。
- 每个商品必须有 `id/name/description/price/quantity`。
- `id` 非空且唯一，价格为正，库存为非负整数。
- 解释：这是应用启动时的数据契约，后面的逻辑都依赖它。

### 2:00–3:05 `test/shop.test.js`：创建购物车和隔离

定位到 `describe('createShop')`：

- 新 shop 的商品目录正确、购物车为空、总价为 0。
- 修改 `getProducts()` 返回的对象，不会改变 shop 内部数据。
- 修改 `getCart()` 返回值也不会改变内部 cart。
- 两个 shop 互相独立。
- 解释为什么用 `createShop()` 闭包：每次测试拿到独立状态，避免测试之间互相污染。

### 3:05–4:10 `test/shop.test.js`：添加、合并、库存边界

定位到 `describe('addToCart')`：

- 添加 2 个 Keyboard，断言购物车行是
  `{ productId: '1', quantity: 2, totalPrice: 1000 }`。
- 添加前不扣库存，库存仍然是 3。
- 连续添加同一商品会合并为一行，并重新计算行总价。
- 刚好添加全部库存（3 个）允许；添加 4 个抛
  `InsufficientStockError`。
- 如果购物车已有 2 个，再添加 2 个，只允许再加 1 个；说明库存检查是累计的。

讲到错误测试时说明：不仅断言抛错，还断言错误类型和 `code`，并且断言
购物车/库存没有被错误地修改。

### 4:10–5:05 `test/shop.test.js`：非法数量与未知商品

- `it.each` 覆盖 `0`、负数、小数、`NaN`、`Infinity`、字符串、`null`、
  `undefined`，全部抛 `InvalidQuantityError`。
- 未知 ID 抛 `ProductNotFoundError`，消息包含 ID。
- 先校验数量，再查找商品；这样错误更明确。

可以指出 `capture/thrownBy` 辅助函数让错误测试更易读。

### 5:05–6:05 `test/shop.test.js`：总价与舍入

- 两行商品总价相加。
- 专门用价格 `0.1` 和 `0.2` 的商品做浮点测试：
  `0.1 × 3` 必须得到 `0.3`，最终总价 `0.5`。
- 说明 `roundMoney()` 在行总价和购物车总价两处使用，避免
  `0.30000000000000004` 这种显示问题。

### 6:05–7:10 `test/shop.test.js`：空购物车结账和成功结账

定位到 `describe('checkout')`：

- 空购物车结账抛 `EmptyCartError`，库存不变。
- 添加 2 个 Keyboard 和 1 个 Mouse，结账返回：
  - `items` 两行；
  - `totalPrice = 1025.5`。
- 结账后 Keyboard 库存从 3 变 1，Mouse 从 4 变 3。
- 购物车清空，总价变 0。
- 再次结账抛 `EmptyCartError`，库存不会被扣第二次。
- 收据是独立副本，修改收据不会影响 shop。

说明：结账先验证所有行，再统一扣库存，因此是原子的。

### 7:10–7:45 `test/cli.test.js` 和 `test/format.test.js`

- CLI 测试不启动真实终端，而是注入 `askQuestion`、`print`、`printError`。
- 用脚本化的答案列表依次输入 `list`、`add 1 2`、`cart`、`checkout`。
- 覆盖：正常流程、未知商品、库存不足、格式错误、非法数量、空购物车结账、
  未知命令、大小写和多余空格、`quit/exit`。
- 断言输出包含对应提示；结账成功时循环结束，并且库存变化。
- `format.test.js` 验证两位小数、SEK 后缀和非法金额。

## 7:45–14:45 第二部分：对应实现

### 7:45–8:40 `src/products.js`：数据

- 展示 4 个商品对象及冻结的数组。
- `Object.freeze` 防止启动数据被意外修改；`createShop()` 仍然会复制一份。
- 价格用 SEK、普通 number；库存字段名严格用 `quantity`。

### 8:40–9:50 `src/shop.js`：错误类型和校验

- 展示 `ShopError` 基类：`code` 给程序判断，`message` 给用户看。
- 子类：`ProductNotFoundError`、`InvalidQuantityError`、
  `InsufficientStockError`、`EmptyCartError`。
- 说明 CLI 只捕获 `ShopError`；未知错误继续抛出，避免掩盖真正的 bug。
- 展示 `assertValidCatalogue()`：重复 ID、负价格、非法库存都在初始化时拒绝。

### 9:50–11:20 `src/shop.js`：`createShop()` 和 `addToCart()`

按代码顺序讲：

- `catalogue` 和 `cart` 是闭包私有变量。
- getter 返回 `{ ...product }` / `{ ...line }`，所以外部改不到内部。
- `addToCart` 流程：
  1. `assertValidQuantity`；
  2. 规范化 ID 并查找商品；
  3. 计算购物车中已有数量；
  4. 剩余可加数量 = 库存 - 已在购物车数量；
  5. 超限抛 `InsufficientStockError`；
  6. 合并或新增行；
  7. 行总价 = 价格 × 数量，并舍入。
- 强调：此时不改库存，库存只在 checkout 扣减。

### 11:20–12:40 `src/shop.js`：`getTotal()` 和 `checkout()`

- `getTotal()` 对行总价求和后再次舍入。
- `checkout()`：
  - 空车抛错；
  - 先取收据快照和总价；
  - `productsToDecrement` 先验证所有行，再执行扣减，保证原子性；
  - 清空 cart；
  - 返回 `{ items, totalPrice }`。
- 解释为什么先验证再扣库存：如果中途失败，不会出现扣了一半的状态。

### 12:40–14:10 `src/cli.js`：命令循环

- 展示 `HELP_LINES`、`printProducts()`、`printCart()`。
- `runCli({ shop, askQuestion, print, printError })`：四个依赖都注入，
  这是测试 CLI 的关键。
- `while (true)`：
  - 读一行、trim；
  - 空行继续；
  - split 后取命令和参数，命令转小写；
  - `switch` 分发。
- `add`：检查参数个数，转成 Number，捕获 `ShopError` 并打印；
- `checkout`：成功打印收据并 `return`，所以循环结束；空车错误后继续循环；
- `quit/exit`：打印 Goodbye 并返回；
- 其他：打印未知命令。

### 14:10–14:45 `src/index.js` 和 `package.json`

- 创建 shop，调用 `runCli`，把真实 `askQuestion` 传进去。
- `finally` 里调用 `noMoreQuestions()`，保证 readline 被关闭。
- `main().catch` 处理未知错误并设置退出码。
- `package.json`：`npm test`、`npm run tests`、`npm run test:watch`、`npm run lint`。
- Dockerfile 使用 Node 24，`npm ci` 安装依赖，入口为 `node src/index.js`。

## 14:45–17:10 第三部分：实际演示

### 14:45–15:25 运行测试

终端输入：

```bash
npm run tests
npm run lint
```

讲解：4 个测试文件、57 个测试全部通过，lint 没有错误。

### 15:25–17:00 运行应用

```bash
npm start
```

依次输入并解释：

```text
list
add 1 2
cart
checkout
```

预期看到：商品列表、添加成功、购物车行总价与总价、收据和总价。
然后重新启动，演示错误路径：

```text
checkout
add 999 1
add 1 99
quit
```

解释：空车结账、未知商品、超出库存都被捕获，循环继续，用户不会被迫重启。

如果需要演示 Docker：

```bash
docker build --no-cache -t assignment1 .
docker run --rm -it assignment1
```

### 17:00–17:10 收尾演示

- 打开 README 的 Assumptions，指出空车结账、库存扣减时机、累计添加、
  两位小数、结账后退出等决定都写进了文档和测试。

## 17:10–18:15 设计取舍与总结

挑 4–5 个点讲：

1. **可测试性**：业务逻辑不依赖终端，CLI 依赖注入，测试不需要真实输入。
2. **状态隔离**：`createShop()` 闭包，每个实例独立；getter 返回副本。
3. **库存正确性**：累计检查、结账时一次性扣减、先校验再修改。
4. **错误处理**：具体错误类型 + 错误码；用户可读消息；未知错误继续抛出。
5. **简单性**：没有引入额外依赖；金额舍入集中在一个函数；假设写进 README。

最后说：我通过测试驱动先定义行为，再实现，最后用单元测试和 CLI 集成测试
验证正常流程与边界情况。

## 可能被问到的问题与回答要点

- **为什么空购物车结账要报错？**
  README 已记录该假设：没有商品时结账不是有效购买。错误返回菜单，用户可以继续操作。
- **为什么添加商品时不扣库存？**
  需求写的是结账时减少库存；购物车阶段只做可用性校验，结账时统一扣减。
- **如何避免超卖？**
  每次添加都计算“库存 - 已在本购物车数量”，超限抛错；结账前再次验证。
- **为什么购物车行还需要 `totalPrice`？**
  需求明确要求该字段；它让购物车展示和总价计算更直接，合并时重新计算。
- **为什么用 `ShopError` 基类？**
  CLI 可以用一个安全边界捕获所有预期业务错误，同时测试能断言具体子类。
- **为什么价格要舍入？**
  JavaScript 浮点数会出现 `0.30000000000000004`；金额显示和总价统一保留两位。
- **为什么测试里可以不用真实终端？**
  `runCli` 的输入输出都是注入的，测试用脚本答案和数组收集输出，稳定且快速。
- **为什么 Docker 使用 Node 24？**
  模板当前 ESLint 10 / Vitest 4 的 engines 不支持 Node 23；Node 24 构建时无警告。
- **还有什么可以改进？**
  持久化、并发库存锁、删除购物车行、税费/多币种；这些超出当前作业范围。

## 录制检查清单

- [ ] 先讲测试，再切实现，顺序清晰。
- [ ] 至少讲 3 个错误/边界测试，不只讲 happy path。
- [ ] 每个测试都指出对应的实现函数。
- [ ] 实际运行 `npm run tests`，显示 57 个测试通过。
- [ ] 实际运行 `npm start`，完成一次购买和一次错误输入。
- [ ] 解释关键设计取舍，而不是逐行朗读代码。
- [ ] 视频长度 10–20 分钟（建议 16–18 分钟）。
- [ ] 视频中看不到隐私信息、其他窗口或与作业无关的内容。
