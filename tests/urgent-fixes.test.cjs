const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const typescript = require("typescript");

function renderComponent(file, overrides = {}, browser = {}, dependencies = {}) {
  let stateIndex = 0;
  const updates = [];
  const react = {
    useState(initial) {
      const index = stateIndex++;
      const value = Object.hasOwn(overrides, index) ? overrides[index] : initial;
      return [value, (next) => updates.push([index, typeof next === "function" ? next(value) : next])];
    },
    useEffect() {},
    useRef(initial) { return { current: initial }; },
  };
  const jsx = (type, props) => ({ type, props: props || {} });
  const source = fs.readFileSync(path.join(__dirname, "..", "components", file), "utf8");
  const code = typescript.transpileModule(source, {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, jsx: typescript.JsxEmit.ReactJSX },
  }).outputText;
  const exported = {};
  vm.runInNewContext(code, {
    exports: exported,
    window: browser,
    console,
    require(name) {
      if (dependencies[name]) return dependencies[name];
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
      if (name === "lucide-react") return new Proxy({}, { get: (_, icon) => icon });
      if (name === "@/lib/utils") return { cn: () => "", formatPrice: String };
      if (name.startsWith("@/lib/")) return {};
      return require(name);
    },
  });
  return { tree: exported.default(), updates };
}

function findAll(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, predicate));
  if (!node || typeof node !== "object") return [];
  return [...(predicate(node) ? [node] : []), ...findAll(node.props?.children, predicate)];
}

test("product editor lets an administrator select Monday and all seven days", () => {
  const { tree, updates } = renderComponent("ProductsPanel.tsx", { 5: true });
  const monday = findAll(tree, (node) => node.type === "label" && Array.isArray(node.props.children) && node.props.children.includes("Mon"))[0];
  assert.ok(monday);
  const checkbox = findAll(monday, (node) => node.type === "input")[0];
  checkbox.props.onChange({ target: { checked: true } });
  assert.deepEqual(Array.from(updates.at(-1)[1].availableDays), ["monday"]);
  const allDays = findAll(tree, (node) => node.type === "input" && node.props.id === "all-days")[0];
  allDays.props.onChange({ target: { checked: true } });
  assert.deepEqual(Array.from(updates.at(-1)[1].availableDays), ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]);
});

test("announcement editor previews selected palette, typefaces, and blended image", () => {
  const form = {
    titleSv: "Nybakat varje dag",
    title: "Freshly baked every day",
    messageSv: "Vi har öppet alla dagar.",
    message: "Open every day.",
    image: "https://example.com/bread.jpg",
    imageAltSv: "Surdegsbröd",
    imageAlt: "Sourdough bread",
    linkUrl: "",
    linkLabelSv: "",
    linkLabel: "",
    published: false,
    sortOrder: 0,
    startsAt: "",
    endsAt: "",
    theme: "flour",
    headingFont: "body",
    bodyFont: "display",
  };
  const dependencies = {
    "@/lib/announcements": {},
    "@/lib/announcement-content": { isSafeAnnouncementUrl: () => true },
  };
  const { tree, updates } = renderComponent(
    "AnnouncementsPanel.tsx",
    { 0: [], 1: false, 7: "new", 8: form, 9: "sv" },
    {},
    dependencies,
  );
  const flourPalette = findAll(tree, (node) => node.props?.["aria-label"] === "Flour palette")[0];
  assert.equal(flourPalette.props["aria-pressed"], true);
  flourPalette.props.onClick();
  assert.equal(updates.findLast(([index]) => index === 8)[1].theme, "flour");
  const headingFont = findAll(tree, (node) => node.type === "select" && node.props["aria-label"] === "Heading typeface")[0];
  const bodyFont = findAll(tree, (node) => node.type === "select" && node.props["aria-label"] === "Body typeface")[0];
  assert.equal(headingFont.props.value, "body");
  assert.equal(bodyFont.props.value, "display");
  assert.ok(findAll(tree, (node) => node.type === "div" && node.props.className?.includes("bg-[#eee6d5]")).length);
  assert.ok(findAll(tree, (node) => node.type === "div" && node.props.className?.includes("md:to-[#eee6d5]")).length);
  assert.ok(findAll(tree, (node) => node.type === "h4" && node.props.className?.includes("font-body")).length);
  assert.ok(findAll(tree, (node) => node.type === "p" && node.props.className?.includes("font-display")).length);
});

const orders = [
  { id: "first", customer: { name: "<script>alert(1)</script>", email: "one@example.com", phone: "123" }, pickupDate: "2026-12-28", pickupTime: "08:00", status: "pending", items: [{ productName: "Bread & bun", quantity: 1, price: 20 }], totalAmount: 20, notes: "<b>note</b>" },
  { id: "second", customer: { name: "Second", email: "two@example.com", phone: "456" }, pickupDate: "2026-12-28", pickupTime: "09:00", status: "confirmed", items: [], totalAmount: 0 },
];

function printButton(tree) {
  return findAll(tree, (node) => node.type === "button" && Array.isArray(node.props.children) && node.props.children.some((child) => typeof child === "string" && child.startsWith("Print")))[0];
}

test("selected orders print after the popup document loads with escaped content", () => {
  let html = "";
  const calls = [];
  const popup = {
    document: {
      open: () => calls.push("open"),
      write: (value) => { html = value; calls.push("write"); },
      close: () => { calls.push("close"); assert.equal(typeof popup.onload, "function"); popup.onload(); },
    },
    focus: () => calls.push("focus"),
    print: () => calls.push("print"),
  };
  const { tree } = renderComponent("OrdersPanel.tsx", { 0: orders, 1: false, 8: new Set(["first"]) }, { open: () => popup });
  printButton(tree).props.onClick();
  assert.deepEqual(calls, ["open", "write", "close", "focus", "print"]);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /Bread &amp; bun/);
  assert.match(html, /&lt;b&gt;note&lt;\/b&gt;/);
  assert.doesNotMatch(html, /Second/);
});

test("blocked print popups produce an actionable error", () => {
  const { tree, updates } = renderComponent("OrdersPanel.tsx", { 0: orders, 1: false }, { open: () => null });
  printButton(tree).props.onClick();
  assert.match(updates.at(-1)[1], /Allow pop-ups/);
});

function loadModule(sourcePath, env, dependencies) {
  const source = fs.readFileSync(sourcePath, "utf8");
  const code = typescript.transpileModule(source, { compilerOptions: { module: typescript.ModuleKind.CommonJS } }).outputText;
  const exported = {};
  vm.runInNewContext(code, {
    exports: exported,
    process: { env },
    console,
    require(name) { return dependencies[name] || require(name); },
  });
  return exported;
}

test("admin fails closed when test mode points at production collections", () => {
  const sourcePath = path.join(__dirname, "../lib/firebase.ts");
  const dependencies = {
    "firebase/app": { initializeApp: () => ({}), getApps: () => [] },
    "firebase/firestore": { getFirestore: () => ({}) },
    "firebase/functions": { getFunctions: () => ({}) },
    "firebase/storage": { getStorage: () => ({}) },
  };
  const env = { NEXT_PUBLIC_TEST_MODE: "true", NEXT_PUBLIC_PRODUCT_DATABASE: "test-products", NEXT_PUBLIC_ORDER_DATABASE: "test-orders" };
  assert.doesNotThrow(() => loadModule(sourcePath, env, dependencies));
  assert.throws(() => loadModule(sourcePath, { ...env, NEXT_PUBLIC_PRODUCT_DATABASE: "products" }, dependencies), /Test mode requires/);
  assert.throws(() => loadModule(sourcePath, { ...env, NEXT_PUBLIC_ORDER_DATABASE: "orders" }, dependencies), /Test mode requires/);
});

test("test mode blocks image storage and customer messaging", async () => {
  const env = { NEXT_PUBLIC_TEST_MODE: "true", NEXT_PUBLIC_PRODUCT_DATABASE: "test-products", NEXT_PUBLIC_ORDER_DATABASE: "test-orders" };
  const dependencies = { "./firebase": { db: {}, storage: {} }, "firebase/firestore": {}, "firebase/storage": {} };
  const products = loadModule(path.join(__dirname, "../lib/products.ts"), env, dependencies);
  const orderOperations = loadModule(path.join(__dirname, "../lib/orders.ts"), env, dependencies);
  await assert.rejects(products.uploadProductImage({ name: "image.png" }, "id"), /disabled in test mode/);
  await assert.rejects(products.deleteProductImage("products/id.png"), /disabled in test mode/);
  await assert.rejects(orderOperations.sendOrderComment("id", "Hello"), /disabled in test mode/);
});
