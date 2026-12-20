// stands in for native modules when the UI check builds an entry (nothing here may be called from a worklet)
const h = new Proxy(function () {}, { get: (t, k) => (k === '__esModule' ? true : h), apply: () => h, construct: () => h });
module.exports = h;
