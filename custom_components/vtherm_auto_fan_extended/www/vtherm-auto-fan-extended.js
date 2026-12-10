const Ee = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], yt = [1, 2, 3, "full"], $t = [1, 2, 3];
class vt extends Error {
  /** The problems of the definition. */
  issues;
  /**
   * @param issues - The problems of the definition.
   */
  constructor(e) {
    super(`The plugin definition is not valid:
${e.map((t) => `  ${t.path}: ${t.message}`).join(`
`)}`), this.name = "UiPluginValidationError", this.issues = e;
  }
}
const bt = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], wt = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], se = ["first", "last", "before", "after", "replace", "remove"], At = ["order", "priority", "position", "weight"];
function b(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function w(s) {
  return typeof s == "string" && s.trim() !== "";
}
function _(s) {
  return typeof s == "string" ? JSON.stringify(s) : String(s);
}
function Et(s, e, t) {
  if (!b(s))
    return t.push({ path: e, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const n = Object.keys(s), i = n.filter((a) => !se.includes(a));
  for (const a of i)
    t.push({ path: `${e}.${a}`, message: `Unknown placement form '${a}', expected one of ${se.join(", ")}. A numeric order is not supported` });
  const r = n.filter((a) => se.includes(a));
  if (r.length !== 1)
    return t.push({ path: e, message: `A placement has exactly one form, found ${r.length === 0 ? "none" : r.join(" and ")}` }), !1;
  const o = r[0], l = s[o];
  return (o === "first" || o === "last") && l !== !0 ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be true, got ${_(l)}` }), !1) : o !== "first" && o !== "last" && !w(l) ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be the identifier of a contribution, got ${_(l)}` }), !1) : i.length === 0;
}
function xe(s, e, t, n) {
  e in s && !w(s[e]) && n.push({ path: `${t}.${e}`, message: `'${e}' must be a non-empty string, got ${_(s[e])}` });
}
function ne(s, e, t, n, i) {
  w(s[e]) || n.push({ path: `${t}.${e}`, message: `'${e}' is required: ${i}` });
}
const V = ["general_config", "thermostat_config"];
function xt(s, e, t, n) {
  V.includes(s) ? e !== "component" && e !== "dashboard" && n.push({ path: t, message: `'save_actions' must be "component" or "dashboard", got ${_(e)}` }) : n.push({ path: t, message: `'save_actions' is only accepted by the contributions of ${V.join(" and ")}` });
}
function Se(s, e, t, n, i) {
  V.includes(s) ? i !== void 0 && n.push({ path: `${t}.${e}`, message: i }) : n.push({ path: `${t}.${e}`, message: `'${e}' is only accepted by the contributions of ${V.join(" and ")}` });
}
const Oe = ["global_widget", "thermostat_widget"], Te = ["columns", "rows"];
function St(s, e, t, n) {
  if (!Oe.includes(s)) {
    n.push({ path: t, message: `'size' is only accepted by the contributions of ${Oe.join(" and ")}` });
    return;
  }
  if (!b(e)) {
    n.push({ path: t, message: `'size' must be an object with 'columns' and 'rows', got ${_(e)}` });
    return;
  }
  for (const i of Object.keys(e).filter((r) => !Te.includes(r)))
    n.push({ path: `${t}.${i}`, message: `Unknown key '${i}' of 'size', expected ${Te.join(" or ")}` });
  "columns" in e && !yt.includes(e.columns) && n.push({ path: `${t}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${_(e.columns)}` }), "rows" in e && !$t.includes(e.rows) && n.push({ path: `${t}.rows`, message: `'rows' must be 1, 2 or 3, got ${_(e.rows)}` });
}
function Ot(s, e, t, n, i) {
  if (!b(t)) {
    i.push({ path: n, message: "A contribution must be an object" });
    return;
  }
  const r = `${s}.`, o = t.id;
  w(o) ? (!o.startsWith(r) || o.length === r.length) && i.push({ path: `${n}.id`, message: `The identifier ${_(o)} must start with the identifier of the plugin and a dot, followed by a name (${r}<name>)` }) : i.push({ path: `${n}.id`, message: "'id' is required and must be a non-empty string" });
  for (const a of At)
    a in t && i.push({ path: `${n}.${a}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let l = !1;
  return "placement" in t && (Et(t.placement, `${n}.placement`, i), l = b(t.placement) && "remove" in t.placement), "on_missing" in t && t.on_missing !== "last" && t.on_missing !== "skip" && i.push({ path: `${n}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${_(t.on_missing)}` }), "visible" in t && typeof t.visible != "function" && i.push({ path: `${n}.visible`, message: "'visible' must be a function" }), l || (bt.includes(e) && ne(t, "title", n, i, "the key of the title in the translation catalog of the plugin"), wt.includes(e) && ne(t, "component", n, i, "the tag name of the custom element"), e === "tab_page" && ne(t, "tab", n, i, "the identifier of the top tab where the entry is shown"), e === "top_tab" && "zone" in t && t.zone !== "start" && t.zone !== "end" && i.push({ path: `${n}.zone`, message: `'zone' must be "start" or "end", got ${_(t.zone)}` }), "save_actions" in t && xt(e, t.save_actions, `${n}.save_actions`, i), "status" in t && Se(e, "status", n, i, typeof t.status == "function" ? void 0 : "'status' must be a function"), "feature" in t && Se(e, "feature", n, i, w(t.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in t && St(e, t.size, `${n}.size`, i), xe(t, "icon", n, i), xe(t, "group", n, i)), w(o) ? o : void 0;
}
function Tt(s) {
  const e = [];
  if (!b(s))
    return [{ path: "definition", message: "The definition must be an object with an 'id' and 'contributions'" }];
  const t = s.id;
  w(t) || e.push({ path: "id", message: "'id' is required and must be a non-empty string" });
  const n = s.translations;
  (!b(n) || !b(n.english)) && e.push({ path: "translations", message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog" });
  const i = s.contributions;
  if (!b(i))
    return e.push({ path: "contributions", message: "'contributions' is required and must be an object with the contributions by hook" }), e;
  for (const [r, o] of Object.entries(i)) {
    if (!Ee.includes(r)) {
      e.push({ path: `contributions.${r}`, message: `Unknown hook '${r}', expected one of ${Ee.join(", ")}` });
      continue;
    }
    if (!Array.isArray(o)) {
      e.push({ path: `contributions.${r}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const l = /* @__PURE__ */ new Map();
    o.forEach((a, d) => {
      const c = `contributions.${r}[${d}]`, h = Ot(w(t) ? t : "", r, a, c, e);
      if (h !== void 0) {
        const g = l.get(h);
        g !== void 0 ? e.push({ path: `${c}.id`, message: `The identifier ${_(h)} is already used by contributions.${r}[${g}]` }) : l.set(h, d);
      }
    });
  }
  return e;
}
function kt(s) {
  const e = Tt(s);
  if (e.length > 0)
    throw new vt(e);
}
class Ct extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const Nt = "VThermUiPluginRegistry";
function Mt() {
  const s = globalThis[Nt];
  if (s === void 0)
    throw new Ct();
  return s;
}
function Pt(s) {
  kt(s), Mt().register(s);
}
function ae(s) {
  return s.trim().toLowerCase().replace(/_/g, "-");
}
function ke(s) {
  const e = ae(s), t = e.split("-")[0] ?? e;
  return [...new Set([e, t, "en"].filter((n) => n !== ""))];
}
function Rt(s) {
  return typeof s == "function";
}
function It(s) {
  const e = Object.keys(s), t = s.default, n = Object.prototype.toString.call(s) === "[object Module]" && "default" in s, i = e.length === 1 && e[0] === "default" && typeof t == "object" && t !== null && typeof t.other != "string";
  return n || i ? t : s;
}
function Ut(s, e, t) {
  const n = new Intl.PluralRules(e).select(t);
  return s[n] ?? s.other;
}
function Dt(s, e = {}) {
  const t = /* @__PURE__ */ new Map([["en", s]]), n = /* @__PURE__ */ new Map();
  for (const [d, c] of Object.entries(e))
    Rt(c) ? n.set(ae(d), c) : t.set(ae(d), c);
  const i = [], r = /* @__PURE__ */ new Set();
  let o = "en";
  const l = (d) => {
    const c = `${d.code}|${d.language}|${d.key}|${d.detail ?? ""}`;
    r.has(c) || (r.add(c), i.push(d));
  }, a = (d, c, h = {}) => {
    const g = ke(d);
    for (const m of g) {
      const y = t.get(m)?.[c];
      if (y === void 0)
        continue;
      m === "en" && g.some(($) => $ !== "en" && t.has($)) && l({ code: "fallback", language: d, key: c });
      let te;
      if (typeof y == "string")
        te = y;
      else {
        const $ = h.count;
        typeof $ != "number" && l({ code: "missing_param", language: d, key: c, detail: "count" }), te = Ut(y, m, typeof $ == "number" ? $ : Number.NaN);
      }
      return te.replace(/\{(\w+)\}/g, ($, we) => {
        const Ae = h[we];
        return Ae === void 0 ? (l({ code: "missing_param", language: d, key: c, detail: we }), $) : String(Ae);
      });
    }
    return l({ code: "missing_key", language: d, key: c }), c;
  };
  return {
    english: s,
    catalogs: e,
    t: (d, c) => a(o, d, c),
    get language() {
      return o;
    },
    async setLanguage(d) {
      o = d, await Promise.all(ke(d).filter((c) => n.has(c) && !t.has(c)).map(async (c) => {
        try {
          const h = await n.get(c)();
          t.set(c, It(h));
        } catch (h) {
          n.delete(c), l({ code: "load_failed", language: c, key: "", detail: h instanceof Error ? h.message : String(h) });
        }
      }));
    },
    resolve: a,
    get warnings() {
      return i;
    }
  };
}
const Lt = {
  features: "core:features"
}, Ht = "versatile_thermostat", Ce = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function jt(s, e) {
  const t = s.devices, n = s.entities;
  if (t === void 0 || n === void 0 || typeof e != "string" || e === "")
    return Ce;
  const i = Object.values(t).find((a) => (a.identifiers ?? []).some((d) => d[0] === Ht && d[1] === e));
  if (i === void 0)
    return Ce;
  const r = [], o = {};
  let l;
  for (const a of Object.values(n)) {
    if (a.device_id !== i.id)
      continue;
    const d = a.entity_id.slice(0, Math.max(0, a.entity_id.indexOf("."))), c = typeof a.translation_key == "string" && a.translation_key !== "" ? a.translation_key : void 0;
    r.push({ entityId: a.entity_id, domain: d, translationKey: c, platform: a.platform }), c !== void 0 && !(c in o) && (o[c] = a.entity_id), d === "climate" && l === void 0 && (l = a.entity_id);
  }
  return { deviceId: i.id, entities: r, climate: l, byKey: o };
}
const zt = ["sensor", "binary_sensor"];
function Ne(s) {
  const e = s.domains ?? [], t = s.device_classes ?? [];
  if (t.length === 0)
    return e.length === 0 ? void 0 : [{ domain: [...e] }];
  const n = s.device_class_domains ?? zt, i = e.length === 0 ? [...n] : e.filter((o) => n.includes(o)), r = e.filter((o) => !n.includes(o));
  return [
    ...i.length === 0 ? [] : [{ domain: i, device_class: [...t] }],
    ...r.length === 0 ? [] : [{ domain: r }]
  ];
}
function M(s, e) {
  return e === void 0 ? {} : { [s]: e };
}
function Ft(s) {
  switch (s.type) {
    case "boolean":
      return { boolean: {} };
    case "number":
    case "integer":
      return {
        number: {
          ...M("min", s.min),
          ...M("max", s.max),
          step: s.step ?? (s.type === "integer" ? 1 : "any"),
          mode: "box",
          ...M("unit_of_measurement", s.unit)
        }
      };
    case "text":
      return { text: s.multiline === !0 ? { multiline: !0 } : {} };
    case "text_list":
      return { text: { multiple: !0 } };
    case "entity":
      return { entity: { ...M("filter", Ne(s)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: s.reorder ?? !0, ...M("filter", Ne(s)) } };
    case "select":
      return { select: { options: s.options.map((e) => ({ value: e.value, label: e.label })), mode: s.mode ?? "dropdown" } };
    case "duration":
      return { duration: {} };
    case "time":
      return { time: {} };
    case "template":
      return { template: {} };
  }
}
const Je = [
  "ha-selector",
  "ha-switch",
  "ha-button",
  "ha-icon",
  "ha-alert",
  "ha-card",
  "ha-dialog",
  "ha-expansion-panel",
  "ha-service-picker",
  "ha-data-table",
  "ha-list-base",
  "ha-list-item-button",
  "ha-progress-button"
], Gt = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), Qe = () => Je.filter((s) => !Gt.has(s)), Me = ["ha-spinner", "ha-circular-progress"], qt = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let Pe;
function ie(s = customElements) {
  const e = [...Je, ...Me], t = Object.fromEntries(e.map((n) => [n, s.get(n) !== void 0]));
  return { loaded: t["ha-selector"], defined: t, spinner: Me.find((n) => t[n]) };
}
const Kt = (s) => Qe().every((e) => s.defined[e]) && s.spinner !== void 0, Re = (s) => new Promise((e) => setTimeout(e, s));
async function Vt(s) {
  try {
    const e = document.createElement("partial-panel-resolver");
    if (typeof e.getRoutes != "function")
      return;
    await e.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await s.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function Bt(s, e) {
  const t = ie(s);
  if (Kt(t) || !qt.some((r) => s.get(r) !== void 0))
    return t;
  const n = Qe().filter((r) => !t.defined[r]), i = Promise.all(n.map((r) => s.whenDefined(r)));
  return await Promise.race([i, Re(e)]), ie(s).loaded || (await Vt(s), await Promise.race([s.whenDefined("ha-selector"), Re(e / 2)])), ie(s);
}
function Wt(s = {}) {
  return Pe ??= Bt(s.registry ?? customElements, s.timeout ?? 1e4), Pe;
}
const K = globalThis, he = K.ShadowRoot && (K.ShadyCSS === void 0 || K.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, ue = /* @__PURE__ */ Symbol(), Ie = /* @__PURE__ */ new WeakMap();
let et = class {
  constructor(e, t, n) {
    if (this._$cssResult$ = !0, n !== ue) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (he && e === void 0) {
      const n = t !== void 0 && t.length === 1;
      n && (e = Ie.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && Ie.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const Yt = (s) => new et(typeof s == "string" ? s : s + "", void 0, ue), tt = (s, ...e) => {
  const t = s.length === 1 ? s[0] : e.reduce((n, i, r) => n + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + s[r + 1], s[0]);
  return new et(t, s, ue);
}, Xt = (s, e) => {
  if (he) s.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const n = document.createElement("style"), i = K.litNonce;
    i !== void 0 && n.setAttribute("nonce", i), n.textContent = t.cssText, s.appendChild(n);
  }
}, Ue = he ? (s) => s : (s) => s instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const n of e.cssRules) t += n.cssText;
  return Yt(t);
})(s) : s;
const { is: Zt, defineProperty: Jt, getOwnPropertyDescriptor: Qt, getOwnPropertyNames: es, getOwnPropertySymbols: ts, getPrototypeOf: ss } = Object, Z = globalThis, De = Z.trustedTypes, ns = De ? De.emptyScript : "", is = Z.reactiveElementPolyfillSupport, D = (s, e) => s, ce = { toAttribute(s, e) {
  switch (e) {
    case Boolean:
      s = s ? ns : null;
      break;
    case Object:
    case Array:
      s = s == null ? s : JSON.stringify(s);
  }
  return s;
}, fromAttribute(s, e) {
  let t = s;
  switch (e) {
    case Boolean:
      t = s !== null;
      break;
    case Number:
      t = s === null ? null : Number(s);
      break;
    case Object:
    case Array:
      try {
        t = JSON.parse(s);
      } catch {
        t = null;
      }
  }
  return t;
} }, st = (s, e) => !Zt(s, e), Le = { attribute: !0, type: String, converter: ce, reflect: !1, useDefault: !1, hasChanged: st };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), Z.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let T = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = Le) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const n = /* @__PURE__ */ Symbol(), i = this.getPropertyDescriptor(e, n, t);
      i !== void 0 && Jt(this.prototype, e, i);
    }
  }
  static getPropertyDescriptor(e, t, n) {
    const { get: i, set: r } = Qt(this.prototype, e) ?? { get() {
      return this[t];
    }, set(o) {
      this[t] = o;
    } };
    return { get: i, set(o) {
      const l = i?.call(this);
      r?.call(this, o), this.requestUpdate(e, l, n);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(e) {
    return this.elementProperties.get(e) ?? Le;
  }
  static _$Ei() {
    if (this.hasOwnProperty(D("elementProperties"))) return;
    const e = ss(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(D("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(D("properties"))) {
      const t = this.properties, n = [...es(t), ...ts(t)];
      for (const i of n) this.createProperty(i, t[i]);
    }
    const e = this[Symbol.metadata];
    if (e !== null) {
      const t = litPropertyMetadata.get(e);
      if (t !== void 0) for (const [n, i] of t) this.elementProperties.set(n, i);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t, n] of this.elementProperties) {
      const i = this._$Eu(t, n);
      i !== void 0 && this._$Eh.set(i, t);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(e) {
    const t = [];
    if (Array.isArray(e)) {
      const n = new Set(e.flat(1 / 0).reverse());
      for (const i of n) t.unshift(Ue(i));
    } else e !== void 0 && t.push(Ue(e));
    return t;
  }
  static _$Eu(e, t) {
    const n = t.attribute;
    return n === !1 ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
  }
  addController(e) {
    (this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
  }
  removeController(e) {
    this._$EO?.delete(e);
  }
  _$E_() {
    const e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
    for (const n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
    e.size > 0 && (this._$Ep = e);
  }
  createRenderRoot() {
    const e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return Xt(e, this.constructor.elementStyles), e;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
  }
  enableUpdating(e) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((e) => e.hostDisconnected?.());
  }
  attributeChangedCallback(e, t, n) {
    this._$AK(e, n);
  }
  _$ET(e, t) {
    const n = this.constructor.elementProperties.get(e), i = this.constructor._$Eu(e, n);
    if (i !== void 0 && n.reflect === !0) {
      const r = (n.converter?.toAttribute !== void 0 ? n.converter : ce).toAttribute(t, n.type);
      this._$Em = e, r == null ? this.removeAttribute(i) : this.setAttribute(i, r), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const n = this.constructor, i = n._$Eh.get(e);
    if (i !== void 0 && this._$Em !== i) {
      const r = n.getPropertyOptions(i), o = typeof r.converter == "function" ? { fromAttribute: r.converter } : r.converter?.fromAttribute !== void 0 ? r.converter : ce;
      this._$Em = i;
      const l = o.fromAttribute(t, r.type);
      this[i] = l ?? this._$Ej?.get(i) ?? l, this._$Em = null;
    }
  }
  requestUpdate(e, t, n, i = !1, r) {
    if (e !== void 0) {
      const o = this.constructor;
      if (i === !1 && (r = this[e]), n ??= o.getPropertyOptions(e), !((n.hasChanged ?? st)(r, t) || n.useDefault && n.reflect && r === this._$Ej?.get(e) && !this.hasAttribute(o._$Eu(e, n)))) return;
      this.C(e, t, n);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(e, t, { useDefault: n, reflect: i, wrapped: r }, o) {
    n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, o ?? t ?? this[e]), r !== !0 || o !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), i === !0 && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (t) {
      Promise.reject(t);
    }
    const e = this.scheduleUpdate();
    return e != null && await e, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
        for (const [i, r] of this._$Ep) this[i] = r;
        this._$Ep = void 0;
      }
      const n = this.constructor.elementProperties;
      if (n.size > 0) for (const [i, r] of n) {
        const { wrapped: o } = r, l = this[i];
        o !== !0 || this._$AL.has(i) || l === void 0 || this.C(i, void 0, r, l);
      }
    }
    let e = !1;
    const t = this._$AL;
    try {
      e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((n) => n.hostUpdate?.()), this.update(t)) : this._$EM();
    } catch (n) {
      throw e = !1, this._$EM(), n;
    }
    e && this._$AE(t);
  }
  willUpdate(e) {
  }
  _$AE(e) {
    this._$EO?.forEach((t) => t.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(e) {
    return !0;
  }
  update(e) {
    this._$Eq &&= this._$Eq.forEach((t) => this._$ET(t, this[t])), this._$EM();
  }
  updated(e) {
  }
  firstUpdated(e) {
  }
};
T.elementStyles = [], T.shadowRootOptions = { mode: "open" }, T[D("elementProperties")] = /* @__PURE__ */ new Map(), T[D("finalized")] = /* @__PURE__ */ new Map(), is?.({ ReactiveElement: T }), (Z.reactiveElementVersions ??= []).push("2.1.2");
const fe = globalThis, He = (s) => s, B = fe.trustedTypes, je = B ? B.createPolicy("lit-html", { createHTML: (s) => s }) : void 0, nt = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, it = "?" + v, rs = `<${it}>`, O = document, j = () => O.createComment(""), z = (s) => s === null || typeof s != "object" && typeof s != "function", pe = Array.isArray, os = (s) => pe(s) || typeof s?.[Symbol.iterator] == "function", re = `[ 	
\f\r]`, P = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ze = /-->/g, Fe = />/g, A = RegExp(`>|${re}(?:([^\\s"'>=/]+)(${re}*=${re}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Ge = /'/g, qe = /"/g, rt = /^(?:script|style|textarea|title)$/i, as = (s) => (e, ...t) => ({ _$litType$: s, strings: e, values: t }), p = as(1), k = /* @__PURE__ */ Symbol.for("lit-noChange"), f = /* @__PURE__ */ Symbol.for("lit-nothing"), Ke = /* @__PURE__ */ new WeakMap(), S = O.createTreeWalker(O, 129);
function ot(s, e) {
  if (!pe(s) || !s.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return je !== void 0 ? je.createHTML(e) : e;
}
const cs = (s, e) => {
  const t = s.length - 1, n = [];
  let i, r = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", o = P;
  for (let l = 0; l < t; l++) {
    const a = s[l];
    let d, c, h = -1, g = 0;
    for (; g < a.length && (o.lastIndex = g, c = o.exec(a), c !== null); ) g = o.lastIndex, o === P ? c[1] === "!--" ? o = ze : c[1] !== void 0 ? o = Fe : c[2] !== void 0 ? (rt.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : c[3] !== void 0 && (o = A) : o === A ? c[0] === ">" ? (o = i ?? P, h = -1) : c[1] === void 0 ? h = -2 : (h = o.lastIndex - c[2].length, d = c[1], o = c[3] === void 0 ? A : c[3] === '"' ? qe : Ge) : o === qe || o === Ge ? o = A : o === ze || o === Fe ? o = P : (o = A, i = void 0);
    const m = o === A && s[l + 1].startsWith("/>") ? " " : "";
    r += o === P ? a + rs : h >= 0 ? (n.push(d), a.slice(0, h) + nt + a.slice(h) + v + m) : a + v + (h === -2 ? l : m);
  }
  return [ot(s, r + (s[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), n];
};
class F {
  constructor({ strings: e, _$litType$: t }, n) {
    let i;
    this.parts = [];
    let r = 0, o = 0;
    const l = e.length - 1, a = this.parts, [d, c] = cs(e, t);
    if (this.el = F.createElement(d, n), S.currentNode = this.el.content, t === 2 || t === 3) {
      const h = this.el.content.firstChild;
      h.replaceWith(...h.childNodes);
    }
    for (; (i = S.nextNode()) !== null && a.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const h of i.getAttributeNames()) if (h.endsWith(nt)) {
          const g = c[o++], m = i.getAttribute(h).split(v), y = /([.?@])?(.*)/.exec(g);
          a.push({ type: 1, index: r, name: y[2], strings: m, ctor: y[1] === "." ? ls : y[1] === "?" ? hs : y[1] === "@" ? us : J }), i.removeAttribute(h);
        } else h.startsWith(v) && (a.push({ type: 6, index: r }), i.removeAttribute(h));
        if (rt.test(i.tagName)) {
          const h = i.textContent.split(v), g = h.length - 1;
          if (g > 0) {
            i.textContent = B ? B.emptyScript : "";
            for (let m = 0; m < g; m++) i.append(h[m], j()), S.nextNode(), a.push({ type: 2, index: ++r });
            i.append(h[g], j());
          }
        }
      } else if (i.nodeType === 8) if (i.data === it) a.push({ type: 2, index: r });
      else {
        let h = -1;
        for (; (h = i.data.indexOf(v, h + 1)) !== -1; ) a.push({ type: 7, index: r }), h += v.length - 1;
      }
      r++;
    }
  }
  static createElement(e, t) {
    const n = O.createElement("template");
    return n.innerHTML = e, n;
  }
}
function C(s, e, t = s, n) {
  if (e === k) return e;
  let i = n !== void 0 ? t._$Co?.[n] : t._$Cl;
  const r = z(e) ? void 0 : e._$litDirective$;
  return i?.constructor !== r && (i?._$AO?.(!1), r === void 0 ? i = void 0 : (i = new r(s), i._$AT(s, t, n)), n !== void 0 ? (t._$Co ??= [])[n] = i : t._$Cl = i), i !== void 0 && (e = C(s, i._$AS(s, e.values), i, n)), e;
}
class ds {
  constructor(e, t) {
    this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(e) {
    const { el: { content: t }, parts: n } = this._$AD, i = (e?.creationScope ?? O).importNode(t, !0);
    S.currentNode = i;
    let r = S.nextNode(), o = 0, l = 0, a = n[0];
    for (; a !== void 0; ) {
      if (o === a.index) {
        let d;
        a.type === 2 ? d = new G(r, r.nextSibling, this, e) : a.type === 1 ? d = new a.ctor(r, a.name, a.strings, this, e) : a.type === 6 && (d = new fs(r, this, e)), this._$AV.push(d), a = n[++l];
      }
      o !== a?.index && (r = S.nextNode(), o++);
    }
    return S.currentNode = O, i;
  }
  p(e) {
    let t = 0;
    for (const n of this._$AV) n !== void 0 && (n.strings !== void 0 ? (n._$AI(e, n, t), t += n.strings.length - 2) : n._$AI(e[t])), t++;
  }
}
class G {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(e, t, n, i) {
    this.type = 2, this._$AH = f, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = i, this._$Cv = i?.isConnected ?? !0;
  }
  get parentNode() {
    let e = this._$AA.parentNode;
    const t = this._$AM;
    return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(e, t = this) {
    e = C(this, e, t), z(e) ? e === f || e == null || e === "" ? (this._$AH !== f && this._$AR(), this._$AH = f) : e !== this._$AH && e !== k && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : os(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== f && z(this._$AH) ? this._$AA.nextSibling.data = e : this.T(O.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: n } = e, i = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = F.createElement(ot(n.h, n.h[0]), this.options)), n);
    if (this._$AH?._$AD === i) this._$AH.p(t);
    else {
      const r = new ds(i, this), o = r.u(this.options);
      r.p(t), this.T(o), this._$AH = r;
    }
  }
  _$AC(e) {
    let t = Ke.get(e.strings);
    return t === void 0 && Ke.set(e.strings, t = new F(e)), t;
  }
  k(e) {
    pe(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let n, i = 0;
    for (const r of e) i === t.length ? t.push(n = new G(this.O(j()), this.O(j()), this, this.options)) : n = t[i], n._$AI(r), i++;
    i < t.length && (this._$AR(n && n._$AB.nextSibling, i), t.length = i);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const n = He(e).nextSibling;
      He(e).remove(), e = n;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}
class J {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(e, t, n, i, r) {
    this.type = 1, this._$AH = f, this._$AN = void 0, this.element = e, this.name = t, this._$AM = i, this.options = r, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(new String()), this.strings = n) : this._$AH = f;
  }
  _$AI(e, t = this, n, i) {
    const r = this.strings;
    let o = !1;
    if (r === void 0) e = C(this, e, t, 0), o = !z(e) || e !== this._$AH && e !== k, o && (this._$AH = e);
    else {
      const l = e;
      let a, d;
      for (e = r[0], a = 0; a < r.length - 1; a++) d = C(this, l[n + a], t, a), d === k && (d = this._$AH[a]), o ||= !z(d) || d !== this._$AH[a], d === f ? e = f : e !== f && (e += (d ?? "") + r[a + 1]), this._$AH[a] = d;
    }
    o && !i && this.j(e);
  }
  j(e) {
    e === f ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class ls extends J {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === f ? void 0 : e;
  }
}
class hs extends J {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== f);
  }
}
class us extends J {
  constructor(e, t, n, i, r) {
    super(e, t, n, i, r), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = C(this, e, t, 0) ?? f) === k) return;
    const n = this._$AH, i = e === f && n !== f || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, r = e !== f && (n === f || i);
    i && this.element.removeEventListener(this.name, this, n), r && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class fs {
  constructor(e, t, n) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    C(this, e);
  }
}
const ps = fe.litHtmlPolyfillSupport;
ps?.(F, G), (fe.litHtmlVersions ??= []).push("3.3.3");
const gs = (s, e, t) => {
  const n = t?.renderBefore ?? e;
  let i = n._$litPart$;
  if (i === void 0) {
    const r = t?.renderBefore ?? null;
    n._$litPart$ = i = new G(e.insertBefore(j(), r), r, void 0, t ?? {});
  }
  return i._$AI(s), i;
};
const ge = globalThis;
class L extends T {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = gs(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return k;
  }
}
L._$litElement$ = !0, L.finalized = !0, ge.litElementHydrateSupport?.({ LitElement: L });
const ms = ge.litElementPolyfillSupport;
ms?.({ LitElement: L });
(ge.litElementVersions ??= []).push("4.2.2");
const at = {
  "contribution.card.title": "Auto fan",
  "widget.title": "Auto fan",
  "widget.disabled": "The auto fan is switched off.",
  "widget.waiting": "No evaluation yet.",
  "widget.current_temperature": "Current temperature",
  "widget.target_temperature": "Target temperature",
  "widget.gap": "Gap",
  "widget.selected": "Selected mode",
  "widget.sent": "Sent mode",
  "widget.withheld": "Withheld mode",
  "widget.withheld_wait": "in {seconds} s",
  "widget.rest": "Rest mode",
  "widget.hysteresis": "Hysteresis",
  "widget.min_delay": "Minimum delay",
  "widget.thresholds": "Thresholds",
  "widget.inactive": "inactive",
  "config.title": "Auto fan",
  "config.group.thresholds": "Thresholds",
  "config.group.control": "Control",
  "config.group.general": "Settings",
  "config.threshold.label": "Threshold “{mode}”",
  "config.field.enabled": "Enable the auto fan",
  "config.field.rest_mode": "Rest mode",
  "config.field.exclusion_patterns": "Exclusion patterns",
  "config.field.fan_mode_select_entity": "Fan-mode source entity",
  "config.field.hysteresis": "Hysteresis",
  "config.field.min_delay": "Minimum delay between changes (minutes)",
  "config.pattern.label": "Exclusion pattern {index}",
  "config.action.save": "Save",
  "config.action.saving": "Saving…",
  "config.action.discard": "Discard",
  "config.action.retry": "Retry",
  "config.action.add_pattern": "Add a pattern",
  "config.action.remove_pattern": "Remove",
  "config.notice.saved": "The configuration was saved.",
  "config.notice.unsaved": "There are unsaved changes.",
  "config.notice.save_to_apply": "Save to refresh the fan modes. Until then the settings below still describe the saved configuration.",
  "config.notice.draft_modes": "This choice offers: {modes}.",
  "config.empty": "This thermostat has no auto fan.",
  "config.loading": "Loading…",
  "error.invalid_regex": "This is not a valid regular expression.",
  "error.unknown_field": "This field is not known to the integration.",
  "error.invalid_type": "This value has the wrong type.",
  "error.out_of_range": "This value is outside the allowed range.",
  "error.unauthorized": "Only an administrator may change this configuration.",
  "error.unknown": "The configuration could not be saved."
}, _s = {
  "contribution.card.title": "Ventilateur auto",
  "widget.title": "Ventilateur auto",
  "widget.disabled": "Le ventilateur auto est désactivé.",
  "widget.waiting": "Aucune évaluation pour l'instant.",
  "widget.current_temperature": "Température actuelle",
  "widget.target_temperature": "Température cible",
  "widget.gap": "Écart",
  "widget.selected": "Mode retenu",
  "widget.sent": "Mode envoyé",
  "widget.withheld": "Mode retenu par le délai",
  "widget.withheld_wait": "dans {seconds} s",
  "widget.rest": "Mode de repos",
  "widget.hysteresis": "Hystérésis",
  "widget.min_delay": "Délai minimum",
  "widget.thresholds": "Seuils",
  "widget.inactive": "inactif",
  "config.title": "Ventilateur auto",
  "config.group.thresholds": "Seuils",
  "config.group.control": "Pilotage",
  "config.group.general": "Réglages",
  "config.threshold.label": "Seuil « {mode} »",
  "config.field.enabled": "Activer le ventilateur auto",
  "config.field.rest_mode": "Mode de repos",
  "config.field.exclusion_patterns": "Motifs d'exclusion",
  "config.field.fan_mode_select_entity": "Entité source des modes de ventilation",
  "config.field.hysteresis": "Hystérésis",
  "config.field.min_delay": "Délai minimum entre deux changements (minutes)",
  "config.pattern.label": "Motif d'exclusion {index}",
  "config.action.save": "Enregistrer",
  "config.action.saving": "Enregistrement…",
  "config.action.discard": "Annuler",
  "config.action.retry": "Réessayer",
  "config.action.add_pattern": "Ajouter un motif",
  "config.action.remove_pattern": "Supprimer",
  "config.notice.saved": "La configuration a été enregistrée.",
  "config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
  "config.notice.save_to_apply": "Enregistrez pour actualiser les modes de ventilation. D'ici là, les réglages ci-dessous décrivent toujours la configuration enregistrée.",
  "config.notice.draft_modes": "Ce choix propose : {modes}.",
  "config.empty": "Ce thermostat n'a pas de ventilateur auto.",
  "config.loading": "Chargement…",
  "error.invalid_regex": "Ce n'est pas une expression régulière valide.",
  "error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
  "error.invalid_type": "Cette valeur n'a pas le bon type.",
  "error.out_of_range": "Cette valeur est hors de la plage autorisée.",
  "error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
  "error.unknown": "La configuration n'a pas pu être enregistrée."
}, W = Dt(at, { fr: _s }), u = W.t;
function ys(s) {
  return s in at;
}
function U(s, e) {
  return ys(s) ? u(s) : u(e);
}
const be = class be extends L {
  constructor() {
    super(), this.narrow = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this._syncLanguage();
  }
  updated(e) {
    super.updated(e), e.has("hass") && this._syncLanguage();
  }
  /**
   * Adopt the language of the dashboard.
   *
   * `setLanguage` is asynchronous, so that a catalog declared as a lazy loader
   * is fetched, which is why the redraw waits for it.
   */
  _syncLanguage() {
    const e = this.hass?.language;
    e === void 0 || e === W.language || W.setLanguage(e).then(() => {
      this.requestUpdate();
    });
  }
};
be.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean }
};
let N = be;
const H = "auto_fan", me = "vtherm_auto_fan_extended", $s = "auto_fan", ct = "threshold.", dt = "enabled", _e = "rest_mode", x = "exclusion_patterns", ye = "fan_mode_select_entity", vs = "hysteresis", bs = "min_delay", ws = "number", As = "select", Es = "entity", xs = "boolean", Ss = "text_list", Os = `${me}/config/get`, Ts = `${me}/config/save`;
function Q(s) {
  return s.startsWith(ct);
}
function lt(s) {
  return Q(s) ? s.slice(ct.length) : s;
}
const $e = "group.thresholds", ve = "group.control", ht = "group.general", ut = "group.exclusions", ks = /* @__PURE__ */ new Set([dt, _e]), Cs = /* @__PURE__ */ new Set([x]);
function Ns(s) {
  return Q(s) ? $e : ks.has(s) ? ve : Cs.has(s) ? ut : ht;
}
const Ms = {
  [dt]: 0,
  [_e]: 1
};
function Ve(s) {
  return Ms[s] ?? 0;
}
const Ps = {
  [ve]: "config.group.control",
  [$e]: "config.group.thresholds",
  [ht]: "config.group.general"
}, Rs = {
  [ye]: "config.field.fan_mode_select_entity",
  [vs]: "config.field.hysteresis",
  [bs]: "config.field.min_delay"
};
function Is(s) {
  return Rs[s];
}
async function Us(s, e) {
  return s.callWS({
    type: Os,
    thermostat: e
  });
}
async function Ds(s, e, t) {
  return s.callWS({
    type: Ts,
    thermostat: e,
    values: t
  });
}
function Be(s) {
  if (typeof s != "object" || s === null)
    return;
  const e = s.code;
  if (typeof e == "string" && e !== "")
    return e;
  const t = s.data;
  if (typeof t == "object" && t !== null) {
    const n = t.code;
    if (typeof n == "string" && n !== "")
      return n;
  }
}
function We(s, e) {
  return s.states[e];
}
function ee(s, e) {
  try {
    return jt(s, e);
  } catch {
    return { deviceId: void 0, entities: [], climate: void 0, byKey: {} };
  }
}
function ft(s, e) {
  return ee(s, e).climate;
}
function Ls(s, e) {
  return e === "" ? !1 : ee(s, e).entities.some(
    (t) => t.platform === me
  );
}
function Ye(s) {
  const e = s?.[$s];
  if (!(typeof e != "object" || e === null || Array.isArray(e)))
    return e;
}
function pt(s, e) {
  const { entities: t, climate: n } = ee(s, e);
  if (n !== void 0) {
    const i = Ye(s.states[n]?.attributes);
    if (i !== void 0)
      return i;
  }
  for (const i of t) {
    if (i.entityId === n)
      continue;
    const r = Ye(s.states[i.entityId]?.attributes);
    if (r !== void 0)
      return r;
  }
}
function E(s) {
  if (typeof s == "number" && Number.isFinite(s))
    return s;
  if (typeof s == "string" && s.trim() !== "") {
    const e = Number(s);
    return Number.isFinite(e) ? e : void 0;
  }
}
function q(s) {
  return typeof s == "string" && s !== "" ? s : void 0;
}
function Hs(s) {
  return typeof s == "boolean" ? s : void 0;
}
function js(s) {
  const e = s?.thresholds;
  if (typeof e != "object" || e === null)
    return {};
  const t = {};
  for (const [n, i] of Object.entries(e))
    t[n] = E(i);
  return t;
}
function zs(s, e) {
  const t = pt(s, e);
  if (t !== void 0)
    return {
      enabled: Hs(t.enabled),
      currentTemperature: E(t.current_temperature),
      targetTemperature: E(t.target_temperature),
      currentGap: E(t.current_gap),
      selectedFanMode: q(t.selected_fan_mode),
      sentFanMode: q(t.sent_fan_mode),
      restMode: q(t.rest_mode),
      thresholds: js(t),
      effectiveHysteresis: E(t.effective_hysteresis),
      effectiveMinDelay: E(t.effective_min_delay),
      withheldFanMode: q(t.withheld_fan_mode),
      withheldRemainingSeconds: E(t.withheld_remaining_seconds)
    };
}
function Xe(s, e) {
  return e === "" ? !1 : pt(s, e) !== void 0 ? !0 : Ls(s, e);
}
function Ze(s, e) {
  const t = ee(s, e).deviceId, n = t === void 0 ? void 0 : s.devices?.[t]?.name;
  if (typeof n == "string" && n !== "")
    return n;
  const i = ft(s, e), r = i === void 0 ? void 0 : s.states[i]?.attributes.friendly_name;
  return typeof r == "string" && r !== "" ? r : e;
}
function Fs(s) {
  switch (s.kind) {
    case ws:
      return {
        type: "number",
        key: s.key,
        // `exactOptionalPropertyTypes` forbids writing `min: undefined`,
        // so each optional bound is spread only when it is known.
        ...s.min === void 0 ? {} : { min: s.min },
        ...s.max === void 0 ? {} : { max: s.max },
        ...s.step === void 0 ? {} : { step: s.step },
        ...s.unit === void 0 ? {} : { unit: s.unit }
      };
    case xs:
      return { type: "boolean", key: s.key };
    case Ss:
      return { type: "text_list", key: s.key };
    case As:
      return { type: "select", key: s.key, options: Gs(s) };
    case Es:
      return {
        type: "entity",
        key: s.key,
        ...s.domains === void 0 ? {} : { domains: s.domains }
      };
    default:
      return { type: "text", key: s.key };
  }
}
function Gs(s) {
  return (s.options ?? []).map((e) => ({ value: e, label: e }));
}
function qs(s) {
  return Ft(Fs(s));
}
const Ks = { text: {} };
function Vs(s) {
  if (Q(s.key))
    return u("config.threshold.label", { mode: lt(s.key) });
  const e = `config.field.${s.key}`;
  return U(e, "config.title");
}
function Bs(s, e) {
  return Array.isArray(s) && Array.isArray(e) ? s.length === e.length && s.every((t, n) => t === e[n]) : s === e;
}
function Ws(s, e) {
  if (s.kind !== "number")
    return e === void 0 ? null : e;
  if (e === "" || e === void 0 || e === null)
    return null;
  const t = typeof e == "number" ? e : Number(e);
  return Number.isFinite(t) ? Number.isInteger(s.step) ? Math.round(t) : t : null;
}
function R(s) {
  const e = s[x];
  return Array.isArray(e) ? e.filter((t) => typeof t == "string") : [];
}
function Ys(s) {
  return s.filter((e) => e !== "");
}
function oe(s) {
  const e = s[ye];
  return typeof e == "string" && e !== "" ? e : null;
}
function Xs(s) {
  const e = s?.options;
  return Array.isArray(e) ? e.filter((t) => typeof t == "string") : [];
}
const Y = class Y extends N {
  constructor() {
    super(), this._draft = {}, this._errors = {}, this._busy = !1, this.thermostatId = "";
  }
  connectedCallback() {
    super.connectedCallback(), this._load();
  }
  updated(e) {
    super.updated(e), e.has("thermostatId") && this.thermostatId !== "" ? this._load() : e.has("hass") && this._payload === void 0 && this._loadError === void 0 && this._load();
  }
  render() {
    if (this.hass === void 0)
      return f;
    if (this._loadError !== void 0)
      return this._renderLoadError();
    const t = this._payload;
    return t === void 0 ? p`<ha-card>
                <div class="card-content"><p class="empty">${u("config.loading")}</p></div>
            </ha-card>` : t.fields.length === 0 ? p`<ha-card>
                <div class="card-content"><p class="empty">${u("config.empty")}</p></div>
            </ha-card>` : p`
            <ha-card>
                <div class="card-content">
                    <h2>${u("config.title")}</h2>
                    ${this._renderNotice()} ${this._renderGroups(t)}
                </div>
                ${this._renderActions(t)}
            </ha-card>
        `;
  }
  // ---------------------------------------------------------------- state
  get _target() {
    return this.thermostatId === "" ? null : this.thermostatId;
  }
  get _values() {
    return this._payload?.values ?? {};
  }
  /**
   * Whether the draft names another fan-mode source entity than the saved one.
   *
   * The offered fan modes describe what the integration has reconciled, and it
   * reconciles only on a save: while this is true, what the card draws below
   * the field is the configuration in effect, not the one being prepared.
   */
  get _sourceChanged() {
    return oe(this._draft) !== oe(this._values);
  }
  /**
   * The fan modes the draft source entity offers right now.
   *
   * The card reads the state it already holds, without asking the integration
   * for anything: the options of the declared entity when it is usable, else
   * the `fan_modes` of the underlying climate, which is the fallback the plugin
   * applies in the same situation. The saved list is the last resort, so an
   * unknown entity never makes the card claim there are no fan modes at all.
   */
  get _draftModes() {
    const e = oe(this._draft);
    if (e !== null && this.hass !== void 0) {
      const t = We(this.hass, e);
      if (t !== void 0 && t.state !== "unavailable" && t.state !== "unknown") {
        const i = Xs(t.attributes);
        if (i.length > 0)
          return i;
      }
      const n = ft(this.hass, this.thermostatId);
      if (n !== void 0) {
        const i = We(this.hass, n)?.attributes.fan_modes;
        if (Array.isArray(i)) {
          const r = i.filter(
            (o) => typeof o == "string"
          );
          if (r.length > 0)
            return r;
        }
      }
    }
    return this._savedModes();
  }
  /** The fan modes of the saved configuration, as the served fields describe them. */
  _savedModes() {
    const e = this._payload?.fields ?? [], t = e.find((n) => n.key === _e);
    return t?.options !== void 0 && t.options.length > 0 ? t.options : e.filter((n) => Q(n.key)).map((n) => lt(n.key));
  }
  /**
   * The keys of the draft that differ from what was loaded.
   *
   * This is the boundary the batch crosses to become JSON, so no value may
   * leave as `undefined`: it would be dropped on the way and the integration
   * would answer a shorter batch with a success. `coerce` already turns an
   * empty control into `null`; this keeps that rule true for any field kind
   * added later.
   */
  get _changes() {
    const e = {};
    for (const [t, n] of Object.entries(this._draft)) {
      const i = t === x ? Ys(R(this._draft)) : n;
      i !== void 0 && !Bs(i, this._values[t]) && (e[t] = i);
    }
    return e;
  }
  get _dirty() {
    return Object.keys(this._changes).length > 0;
  }
  async _load() {
    const e = this.hass;
    if (e !== void 0) {
      try {
        const t = await Us(e, this._target);
        this._apply(t), this._notice = void 0, this._loadError = void 0;
      } catch (t) {
        this._loadError = U(
          `error.${Be(t) ?? ""}`,
          "error.unknown"
        );
      }
      this.requestUpdate();
    }
  }
  /** Replace the loaded values and the draft with an answer of the integration. */
  _apply(e) {
    this._payload = e, this._draft = { ...e.values }, this._errors = {};
  }
  async _save() {
    const e = this.hass;
    if (e === void 0 || this._busy)
      return;
    const t = this._changes;
    if (Object.keys(t).length !== 0) {
      this._busy = !0, this._notice = void 0, this.requestUpdate();
      try {
        const n = await Ds(e, this._target, t);
        this._afterSave(n);
      } catch (n) {
        this._notice = {
          kind: "error",
          text: U(`error.${Be(n) ?? ""}`, "error.unknown")
        };
      }
      this._busy = !1, this.requestUpdate();
    }
  }
  /**
   * Take a save answer.
   *
   * The answer is authoritative: a written batch comes back with the values
   * that were applied, and a refused one with the values in effect plus the
   * codes. A refusal keeps the draft as it is typed, so the user corrects the
   * field that was refused instead of losing what they entered.
   */
  _afterSave(e) {
    if (e.saved) {
      this._apply(e), this._notice = { kind: "success", text: u("config.notice.saved") };
      return;
    }
    this._payload = e, this._errors = e.errors, this._notice = void 0;
  }
  _discard() {
    this._draft = { ...this._values }, this._errors = {}, this._notice = void 0, this.requestUpdate();
  }
  // --------------------------------------------------------------- render
  _renderLoadError() {
    return p`
            <ha-card>
                <div class="card-content">
                    <p class="notice error">${this._loadError}</p>
                </div>
                <div class="card-actions">
                    <button class="primary" @click=${() => {
      this._reload();
    }}>
                        ${u("config.action.retry")}
                    </button>
                </div>
            </ha-card>
        `;
  }
  async _reload() {
    this._loadError = void 0, await this._load();
  }
  _renderNotice() {
    const e = this._notice;
    return e === void 0 ? f : p`<p class="notice ${e.kind}">${e.text}</p>`;
  }
  /**
   * Draw the fields group by group.
   *
   * The group order is the card's, not the transport's: the two entities that
   * say whether the feature runs at all come first, then the thresholds that
   * tune it, then the stored configuration. Inside a group a key of `rankOf`
   * sorts before the others, so the switch precedes the rest mode the
   * integration serves first.
   */
  _renderGroups(e) {
    const t = /* @__PURE__ */ new Map();
    for (const i of e.fields) {
      const r = Ns(i.key), o = t.get(r);
      o === void 0 ? t.set(r, [i]) : o.push(i);
    }
    const n = [ve, $e, ...t.keys()].filter(
      (i, r, o) => t.has(i) && o.indexOf(i) === r
    );
    return p`${n.map((i) => {
      const o = (t.get(i) ?? []).slice().sort((l, a) => Ve(l.key) - Ve(a.key));
      return this._renderGroup(i, o);
    })}`;
  }
  _renderGroup(e, t) {
    if (e === ut)
      return this._renderPatterns();
    const n = Ps[e];
    return p`
            ${n === void 0 ? f : p`<h3>${u(n)}</h3>`}
            <div class="fields">${t.map((i) => this._renderField(i))}</div>
        `;
  }
  /**
   * Draw the exclusion patterns: one block per pattern, three blocks a line.
   *
   * The block count is the draft list, so an added block exists before its
   * value does; the list itself is only rebuilt for the save, where a blank
   * block is dropped. An empty list still gets one block, so the field is
   * never invisible once the last pattern has been removed.
   */
  _renderPatterns() {
    const e = R(this._draft), t = e.length === 0 ? [""] : e, n = this._errors[x];
    return p`
            <div class="pattern-row">
                ${t.map((i, r) => this._renderPattern(i, r))}
            </div>
            <div class="pattern-row-actions">
                <button @click=${() => this._onPatternAdded()}>
                    ${u("config.action.add_pattern")}
                </button>
            </div>
            ${n === void 0 ? f : p`<span class="error"
                      >${U(`error.${n}`, "error.unknown")}</span
                  >`}
        `;
  }
  _renderPattern(e, t) {
    return p`
            <div class="pattern">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${Ks}
                    .value=${e}
                    .label=${u("config.pattern.label", { index: t + 1 })}
                    .disabled=${this._busy}
                    .required=${!1}
                    @value-changed=${(n) => this._onPatternChanged(t, n.detail.value)}
                ></ha-selector>
                <button @click=${() => this._onPatternRemoved(t)}>
                    ${u("config.action.remove_pattern")}
                </button>
            </div>
        `;
  }
  _onPatternChanged(e, t) {
    const n = [...R(this._draft)];
    n[e] = typeof t == "string" ? t : "", this._writePatterns(n);
  }
  _onPatternAdded() {
    this._writePatterns([...R(this._draft), ""]);
  }
  /**
   * Remove one block.
   *
   * Removing the last block leaves an empty list rather than an absent key,
   * so the save clears the patterns instead of leaving them unmentioned.
   */
  _onPatternRemoved(e) {
    const t = [...R(this._draft)];
    t.splice(e, 1), this._writePatterns(t);
  }
  _writePatterns(e) {
    if (this._draft = { ...this._draft, [x]: e }, this._errors[x] !== void 0) {
      const t = { ...this._errors };
      delete t[x], this._errors = t;
    }
    this._notice = void 0, this.requestUpdate();
  }
  /**
   * Draw one editable field.
   *
   * The title above the control comes from `titleOf`: a field that shares its
   * row with a control of another kind gets one, so the cells of the row start
   * their control at the same vertical offset. It is drawn here rather than
   * given to the control because Home Assistant has no way to ask for it: an
   * entity picker draws its label above the picker while a box-mode number
   * draws it inside the box, and neither can be moved.
   *
   * `.required` is bound explicitly because `ha-selector` defaults it to
   * `true`: left unbound, every field would be drawn with a required marker,
   * and Home Assistant's picker also hides its clear button while a field is
   * required, which would make a stored value impossible to remove here.
   * Nothing in this card is required — a value the integration refuses is
   * answered by the save, not by the control.
   */
  _renderField(e) {
    const t = this._errors[e.key], n = this._draft[e.key], i = Is(e.key);
    return p`
            <div class="field">
                ${i === void 0 ? f : p`<span class="field-title">${u(i)}</span>`}
                <ha-selector
                    .hass=${this.hass}
                    .selector=${qs(e)}
                    .value=${n}
                    .label=${Vs(e)}
                    .disabled=${this._busy}
                    .required=${!1}
                    @value-changed=${(r) => this._onFieldChanged(e, r.detail.value)}
                ></ha-selector>
                ${e.key === ye ? this._renderStaleModes() : f}
                ${t === void 0 ? f : p`<span class="error">${U(`error.${t}`, "error.unknown")}</span>`}
            </div>
        `;
  }
  /**
   * Say that the modes below still describe the saved configuration, and which
   * modes the draft entity offers instead.
   *
   * Nothing here is a field: the indication is drawn under the picker, it carries
   * no key, it is never sent, and it never becomes a threshold. It says what the
   * user is about to get, and the save stays the only way to get it.
   */
  _renderStaleModes() {
    if (!this._sourceChanged)
      return f;
    const e = this._draftModes;
    return p`
            <p class="notice info">${u("config.notice.save_to_apply")}</p>
            ${e.length === 0 ? f : p`<p class="notice info">
                      ${u("config.notice.draft_modes", { modes: e.join(", ") })}
                  </p>`}
        `;
  }
  _onFieldChanged(e, t) {
    if (this._draft = { ...this._draft, [e.key]: Ws(e, t) }, this._errors[e.key] !== void 0) {
      const n = { ...this._errors };
      delete n[e.key], this._errors = n;
    }
    this._notice = void 0, this.requestUpdate();
  }
  /**
   * Draw the action row: aligned to the end, the save action last.
   *
   * The order and the alignment are asserted by a test, because the row is the
   * only place that says whether the draft has been written.
   */
  _renderActions(e) {
    const t = this._dirty && !this._busy && e.thermostat !== null;
    return p`
            <div class="card-actions">
                ${this._dirty ? p`<span class="unsaved">${u("config.notice.unsaved")}</span>` : f}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy}
                    @click=${() => this._discard()}
                >
                    ${u("config.action.discard")}
                </button>
                <button
                    class="primary save"
                    ?disabled=${!t}
                    @click=${() => {
      this._save();
    }}
                >
                    ${this._busy ? u("config.action.saving") : u("config.action.save")}
                </button>
            </div>
        `;
  }
};
Y.properties = {
  ...N.properties,
  thermostatId: { attribute: !1, type: String }
}, Y.styles = tt`
        /* The section sits where a native configuration section sits: the same
           margin around it, and a card of the same width. The dashboard adds no
           frame around a plugin's contribution, so this element draws the
           surface that a native section draws around its own. */
        :host {
            display: block;
            box-sizing: border-box;
            padding: 16px;
            color: var(--primary-text-color);
        }
        /* The frame is a ha-card, as in the configuration sections of the
           dashboard. An environment without ha-card still renders the children,
           only without the frame. */
        ha-card {
            display: block;
            max-width: 1240px;
            background-color: var(--vtherm-surface, var(--card-background-color));
            border: 1px solid var(--vtherm-border, var(--divider-color));
            border-radius: var(--ha-card-border-radius, 12px);
        }
        .card-content {
            padding: 16px;
        }
        h2 {
            margin: 0 0 12px;
            font-size: 1.125rem;
            font-weight: 500;
        }
        h3 {
            margin: 16px 0 0;
            font-size: 0.875rem;
            font-weight: 500;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: var(--secondary-text-color);
        }
        .fields {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
            column-gap: 16px;
            align-items: start;
            margin: 12px 0 0;
        }
        .field {
            display: block;
            margin: 0 0 12px;
            /* A grid item defaults to min-width: auto, which keeps it as wide
               as its content: a control that is wide by nature would then
               stretch the whole column instead of shrinking to it. */
            min-width: 0;
        }
        .field-title {
            /* Home Assistant does not put the labels of a mixed row at the same
               place: an entity picker draws its own label above the picker, a
               box-mode number draws it inside the box. The cells of the row
               start at the same top edge, so a cell with a label above its
               control would begin one label height lower. This title gives every
               cell that leading line, and its 8px bottom margin mirrors the
               picker's own label rule so the two line up exactly. It carries the
               h3 typography without being an h3: a heading per field would
               change the outline of the card. */
            display: block;
            margin: 0 0 8px;
            font-size: 0.875rem;
            font-weight: 500;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: var(--secondary-text-color);
        }
        .pattern-row {
            /* The patterns are a list, so they are drawn as blocks on their own
               line rather than as one control in a column of the settings row:
               a multi-line list control stretches its column to its own height
               and leaves the other settings floating beside it. auto-fit with a
               floor width keeps three blocks per line on a wide card and drops
               to fewer rather than squeezing one below a usable width. */
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
            column-gap: 16px;
            align-items: start;
            margin: 12px 0 0;
        }
        .pattern {
            display: flex;
            align-items: flex-start;
            gap: 4px;
            margin: 0 0 12px;
            min-width: 0;
        }
        .pattern ha-selector {
            flex: 1 1 auto;
            min-width: 0;
        }
        .pattern-row-actions {
            margin: 0 0 12px;
        }
        .error {
            display: block;
            margin: 4px 0 0;
            color: var(--error-color);
            font-size: 0.75rem;
        }
        .notice {
            margin: 0 0 12px;
            padding: 8px 12px;
            border-radius: 4px;
        }
        .notice.success {
            background: var(--success-color);
            color: var(--text-primary-color);
        }
        .notice.error {
            background: var(--error-color);
            color: var(--text-primary-color);
        }
        .notice.info {
            background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
            color: var(--primary-text-color);
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .card-actions {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            padding: 8px 16px 16px;
        }
        button {
            padding: 6px 16px;
            border: 1px solid var(--divider-color);
            border-radius: 4px;
            background: none;
            color: var(--primary-text-color);
            font: inherit;
            cursor: pointer;
        }
        button.primary {
            border-color: var(--primary-color);
            background: var(--primary-color);
            color: var(--text-primary-color);
        }
        button:disabled {
            opacity: 0.5;
            cursor: default;
        }
    `;
let de = Y;
const I = "—";
function Zs(s) {
  return Object.entries(s).filter(
    (e) => e[1] !== void 0
  );
}
const X = class X extends N {
  constructor() {
    super(), this.thermostatId = "";
  }
  render() {
    const e = this.hass;
    if (e === void 0 || this.thermostatId === "")
      return f;
    const t = zs(e, this.thermostatId);
    return t === void 0 ? this._renderUnavailable(e) : p`
            <h2>${u("widget.title")}</h2>
            <p class="subtitle">${Ze(e, this.thermostatId)}</p>
            ${this._renderBody(t)}
        `;
  }
  _renderUnavailable(e) {
    return p`
            <h2>${u("widget.title")}</h2>
            <p class="subtitle">${Ze(e, this.thermostatId)}</p>
            <p class="empty">${u("widget.waiting")}</p>
        `;
  }
  _renderBody(e) {
    const t = this._renderThresholds(e);
    return e.enabled === !1 ? p`<p class="notice">${u("widget.disabled")}</p>${t}` : p`${this._renderDecision(e)}${t}`;
  }
  /**
   * Draw the decision in the order the Python section publishes it.
   *
   * One exception, asked for by the specification: the withheld change is drawn
   * right after the applied mode rather than at the end of the section, because
   * the two only read together.
   *
   * The two settings follow the modes they act on: the hysteresis explains a
   * rise that the gap alone would have made, the minimum delay explains a mode
   * that does not follow the gap at all. Both are what Python published, never
   * a value read back from an entity, so the table says what the last decision
   * used. `0` is a setting switched off, so both are tested against
   * `undefined`, never against truth.
   */
  _renderDecision(e) {
    return p`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${u("widget.current_temperature")}</th>
                        <td class="value ${this._classOf(e.currentTemperature)}">
                            ${this._renderTemperature(e.currentTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.target_temperature")}</th>
                        <td class="value ${this._classOf(e.targetTemperature)}">
                            ${this._renderTemperature(e.targetTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.gap")}</th>
                        <td class="value ${this._classOf(e.currentGap)}">
                            ${this._renderGap(e.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.selected")}</th>
                        <td class="value ${e.selectedFanMode === void 0 ? "missing" : ""}">
                            ${e.selectedFanMode ?? I}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.sent")}</th>
                        <td class="value ${e.sentFanMode === void 0 ? "missing" : ""}">
                            ${e.sentFanMode ?? I}
                        </td>
                    </tr>
                    ${this._renderWithheld(e)}
                    <tr>
                        <th scope="row">${u("widget.rest")}</th>
                        <td class="value ${e.restMode === void 0 ? "missing" : ""}">
                            ${e.restMode ?? I}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.hysteresis")}</th>
                        <td class="value ${this._classOf(e.effectiveHysteresis)}">
                            ${this._renderHysteresis(e.effectiveHysteresis)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.min_delay")}</th>
                        <td class="value ${this._classOf(e.effectiveMinDelay)}">
                            ${this._renderMinDelay(e.effectiveMinDelay)}
                        </td>
                    </tr>
                </tbody>
            </table>
        `;
  }
  /**
   * Draw the change the minimum delay is holding back, next to the one applied.
   *
   * Nothing is drawn when no change is withheld: a row saying so would be noise
   * on a section that never withholds. The wait is only drawn when Python
   * published it, so a delay the manager could not time shows the mode alone.
   *
   * The withheld mode is whatever Python published, never a mode derived here:
   * the widget reports the decision, it does not take it.
   */
  _renderWithheld(e) {
    if (e.withheldFanMode === void 0)
      return "";
    const t = e.withheldRemainingSeconds;
    return p`
            <tr>
                <th scope="row">${u("widget.withheld")}</th>
                <td class="value withheld">
                    ${e.withheldFanMode}${t === void 0 ? "" : ` (${this._renderSeconds(t)})`}
                </td>
            </tr>
        `;
  }
  /**
   * Draw the thresholds, in the order Python published them.
   *
   * A `fan_mode` whose threshold is unknown is left out rather than drawn as a
   * dash: a mode without a threshold never participates in the selection, so
   * listing it would read as a mode the regulation may pick while it cannot.
   * A key this bundle does not know is drawn as it is rather than dropped: a
   * newer integration may publish a `fan_mode` that did not exist at build
   * time, and hiding it would make the dashboard disagree with the runtime.
   */
  _renderThresholds(e) {
    const t = Zs(e.thresholds);
    return t.length === 0 ? p`` : p`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${u("widget.thresholds")}</th>
                        <th scope="col"></th>
                    </tr>
                </thead>
                <tbody>
                    ${t.map(
      ([n, i]) => this._renderThresholdRow(n, i)
    )}
                </tbody>
            </table>
        `;
  }
  _renderThresholdRow(e, t) {
    return t === 0 ? p`
                <tr>
                    <th scope="row">${e}</th>
                    <td class="value inactive">${u("widget.inactive")}</td>
                </tr>
            ` : p`
            <tr>
                <th scope="row">${e}</th>
                <td class="value">${t}</td>
            </tr>
        `;
  }
  _renderTemperature(e) {
    if (e === void 0)
      return I;
    const t = this.hass?.config?.unit_system?.temperature, n = e.toFixed(1);
    return t === void 0 ? n : `${n} ${t}`;
  }
  _renderGap(e) {
    return this._renderTemperature(e);
  }
  /**
   * Draw the hysteresis, in the temperature unit of the thermostat.
   *
   * The same precision as the temperatures it is subtracted from, so the value
   * the widget shows is the one the selection used.
   */
  _renderHysteresis(e) {
    return this._renderTemperature(e);
  }
  /**
   * Draw the minimum delay, in minutes.
   *
   * Python publishes it as a number, so it may hold a fractional minute; the
   * trailing zeros are dropped rather than printed as a time the manager does
   * not use.
   */
  _renderMinDelay(e) {
    return e === void 0 ? I : `${Number.isInteger(e) ? e : e.toFixed(1)} min`;
  }
  _renderSeconds(e) {
    return u("widget.withheld_wait", { seconds: String(e) });
  }
  _classOf(e) {
    return e === void 0 ? "missing" : "";
  }
};
X.properties = {
  ...N.properties,
  thermostatId: { attribute: !1, type: String }
}, X.styles = tt`
        :host {
            display: block;
            padding: 16px;
        }
        h2 {
            margin: 0 0 4px;
            font-size: 1rem;
            font-weight: 500;
        }
        .subtitle {
            margin: 0 0 12px;
            color: var(--secondary-text-color);
            font-size: 0.875rem;
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .notice {
            margin: 0 0 12px;
            padding: 8px 12px;
            border-radius: var(--ha-card-border-radius, 8px);
            background: var(--secondary-background-color);
            color: var(--secondary-text-color);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.875rem;
        }
        th,
        td {
            padding: 6px 8px;
            text-align: start;
            border-bottom: 1px solid var(--divider-color);
        }
        th {
            color: var(--secondary-text-color);
            font-weight: 500;
        }
        td.value {
            text-align: end;
            font-variant-numeric: tabular-nums;
        }
        td.missing {
            color: var(--secondary-text-color);
        }
        td.inactive {
            color: var(--secondary-text-color);
            font-style: italic;
        }
    `;
let le = X;
const gt = `${H}-widget`, mt = `${H}-config-card`;
function _t(s, e) {
  customElements.get(s) === void 0 && customElements.define(s, e);
}
_t(gt, le);
_t(mt, de);
Wt();
Pt({
  id: H,
  translations: W,
  contributions: {
    thermostat_widget: [
      {
        id: `${H}.widget.overview`,
        component: gt,
        size: { columns: 1 },
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => Xe(s, e)
      }
    ],
    thermostat_config: [
      {
        id: `${H}.config.auto_fan`,
        component: mt,
        title: "contribution.card.title",
        icon: "mdi:fan-auto",
        group: Lt.features,
        // The card owns its cycle: the dashboard cannot write our fields,
        // so it must draw no save bar of its own.
        save_actions: "component",
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => Xe(s, e)
      }
    ]
  }
});
