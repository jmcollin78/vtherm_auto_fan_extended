const ye = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], lt = [1, 2, 3, "full"], ht = [1, 2, 3];
class ut extends Error {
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
const ft = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], pt = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], Q = ["first", "last", "before", "after", "replace", "remove"], gt = ["order", "priority", "position", "weight"];
function b(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function w(s) {
  return typeof s == "string" && s.trim() !== "";
}
function _(s) {
  return typeof s == "string" ? JSON.stringify(s) : String(s);
}
function mt(s, e, t) {
  if (!b(s))
    return t.push({ path: e, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const n = Object.keys(s), i = n.filter((a) => !Q.includes(a));
  for (const a of i)
    t.push({ path: `${e}.${a}`, message: `Unknown placement form '${a}', expected one of ${Q.join(", ")}. A numeric order is not supported` });
  const r = n.filter((a) => Q.includes(a));
  if (r.length !== 1)
    return t.push({ path: e, message: `A placement has exactly one form, found ${r.length === 0 ? "none" : r.join(" and ")}` }), !1;
  const o = r[0], l = s[o];
  return (o === "first" || o === "last") && l !== !0 ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be true, got ${_(l)}` }), !1) : o !== "first" && o !== "last" && !w(l) ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be the identifier of a contribution, got ${_(l)}` }), !1) : i.length === 0;
}
function ve(s, e, t, n) {
  e in s && !w(s[e]) && n.push({ path: `${t}.${e}`, message: `'${e}' must be a non-empty string, got ${_(s[e])}` });
}
function ee(s, e, t, n, i) {
  w(s[e]) || n.push({ path: `${t}.${e}`, message: `'${e}' is required: ${i}` });
}
const K = ["general_config", "thermostat_config"];
function _t(s, e, t, n) {
  K.includes(s) ? e !== "component" && e !== "dashboard" && n.push({ path: t, message: `'save_actions' must be "component" or "dashboard", got ${_(e)}` }) : n.push({ path: t, message: `'save_actions' is only accepted by the contributions of ${K.join(" and ")}` });
}
function be(s, e, t, n, i) {
  K.includes(s) ? i !== void 0 && n.push({ path: `${t}.${e}`, message: i }) : n.push({ path: `${t}.${e}`, message: `'${e}' is only accepted by the contributions of ${K.join(" and ")}` });
}
const we = ["global_widget", "thermostat_widget"], Ae = ["columns", "rows"];
function $t(s, e, t, n) {
  if (!we.includes(s)) {
    n.push({ path: t, message: `'size' is only accepted by the contributions of ${we.join(" and ")}` });
    return;
  }
  if (!b(e)) {
    n.push({ path: t, message: `'size' must be an object with 'columns' and 'rows', got ${_(e)}` });
    return;
  }
  for (const i of Object.keys(e).filter((r) => !Ae.includes(r)))
    n.push({ path: `${t}.${i}`, message: `Unknown key '${i}' of 'size', expected ${Ae.join(" or ")}` });
  "columns" in e && !lt.includes(e.columns) && n.push({ path: `${t}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${_(e.columns)}` }), "rows" in e && !ht.includes(e.rows) && n.push({ path: `${t}.rows`, message: `'rows' must be 1, 2 or 3, got ${_(e.rows)}` });
}
function yt(s, e, t, n, i) {
  if (!b(t)) {
    i.push({ path: n, message: "A contribution must be an object" });
    return;
  }
  const r = `${s}.`, o = t.id;
  w(o) ? (!o.startsWith(r) || o.length === r.length) && i.push({ path: `${n}.id`, message: `The identifier ${_(o)} must start with the identifier of the plugin and a dot, followed by a name (${r}<name>)` }) : i.push({ path: `${n}.id`, message: "'id' is required and must be a non-empty string" });
  for (const a of gt)
    a in t && i.push({ path: `${n}.${a}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let l = !1;
  return "placement" in t && (mt(t.placement, `${n}.placement`, i), l = b(t.placement) && "remove" in t.placement), "on_missing" in t && t.on_missing !== "last" && t.on_missing !== "skip" && i.push({ path: `${n}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${_(t.on_missing)}` }), "visible" in t && typeof t.visible != "function" && i.push({ path: `${n}.visible`, message: "'visible' must be a function" }), l || (ft.includes(e) && ee(t, "title", n, i, "the key of the title in the translation catalog of the plugin"), pt.includes(e) && ee(t, "component", n, i, "the tag name of the custom element"), e === "tab_page" && ee(t, "tab", n, i, "the identifier of the top tab where the entry is shown"), e === "top_tab" && "zone" in t && t.zone !== "start" && t.zone !== "end" && i.push({ path: `${n}.zone`, message: `'zone' must be "start" or "end", got ${_(t.zone)}` }), "save_actions" in t && _t(e, t.save_actions, `${n}.save_actions`, i), "status" in t && be(e, "status", n, i, typeof t.status == "function" ? void 0 : "'status' must be a function"), "feature" in t && be(e, "feature", n, i, w(t.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in t && $t(e, t.size, `${n}.size`, i), ve(t, "icon", n, i), ve(t, "group", n, i)), w(o) ? o : void 0;
}
function vt(s) {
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
    if (!ye.includes(r)) {
      e.push({ path: `contributions.${r}`, message: `Unknown hook '${r}', expected one of ${ye.join(", ")}` });
      continue;
    }
    if (!Array.isArray(o)) {
      e.push({ path: `contributions.${r}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const l = /* @__PURE__ */ new Map();
    o.forEach((a, d) => {
      const c = `contributions.${r}[${d}]`, h = yt(w(t) ? t : "", r, a, c, e);
      if (h !== void 0) {
        const g = l.get(h);
        g !== void 0 ? e.push({ path: `${c}.id`, message: `The identifier ${_(h)} is already used by contributions.${r}[${g}]` }) : l.set(h, d);
      }
    });
  }
  return e;
}
function bt(s) {
  const e = vt(s);
  if (e.length > 0)
    throw new ut(e);
}
class wt extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const At = "VThermUiPluginRegistry";
function Et() {
  const s = globalThis[At];
  if (s === void 0)
    throw new wt();
  return s;
}
function St(s) {
  bt(s), Et().register(s);
}
function ne(s) {
  return s.trim().toLowerCase().replace(/_/g, "-");
}
function Ee(s) {
  const e = ne(s), t = e.split("-")[0] ?? e;
  return [...new Set([e, t, "en"].filter((n) => n !== ""))];
}
function xt(s) {
  return typeof s == "function";
}
function Ot(s) {
  const e = Object.keys(s), t = s.default, n = Object.prototype.toString.call(s) === "[object Module]" && "default" in s, i = e.length === 1 && e[0] === "default" && typeof t == "object" && t !== null && typeof t.other != "string";
  return n || i ? t : s;
}
function Tt(s, e, t) {
  const n = new Intl.PluralRules(e).select(t);
  return s[n] ?? s.other;
}
function kt(s, e = {}) {
  const t = /* @__PURE__ */ new Map([["en", s]]), n = /* @__PURE__ */ new Map();
  for (const [d, c] of Object.entries(e))
    xt(c) ? n.set(ne(d), c) : t.set(ne(d), c);
  const i = [], r = /* @__PURE__ */ new Set();
  let o = "en";
  const l = (d) => {
    const c = `${d.code}|${d.language}|${d.key}|${d.detail ?? ""}`;
    r.has(c) || (r.add(c), i.push(d));
  }, a = (d, c, h = {}) => {
    const g = Ee(d);
    for (const m of g) {
      const $ = t.get(m)?.[c];
      if ($ === void 0)
        continue;
      m === "en" && g.some((y) => y !== "en" && t.has(y)) && l({ code: "fallback", language: d, key: c });
      let X;
      if (typeof $ == "string")
        X = $;
      else {
        const y = h.count;
        typeof y != "number" && l({ code: "missing_param", language: d, key: c, detail: "count" }), X = Tt($, m, typeof y == "number" ? y : Number.NaN);
      }
      return X.replace(/\{(\w+)\}/g, (y, _e) => {
        const $e = h[_e];
        return $e === void 0 ? (l({ code: "missing_param", language: d, key: c, detail: _e }), y) : String($e);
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
      o = d, await Promise.all(Ee(d).filter((c) => n.has(c) && !t.has(c)).map(async (c) => {
        try {
          const h = await n.get(c)();
          t.set(c, Ot(h));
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
const Ct = {
  features: "core:features"
}, Nt = "versatile_thermostat", Se = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function Mt(s, e) {
  const t = s.devices, n = s.entities;
  if (t === void 0 || n === void 0 || typeof e != "string" || e === "")
    return Se;
  const i = Object.values(t).find((a) => (a.identifiers ?? []).some((d) => d[0] === Nt && d[1] === e));
  if (i === void 0)
    return Se;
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
const Pt = ["sensor", "binary_sensor"];
function xe(s) {
  const e = s.domains ?? [], t = s.device_classes ?? [];
  if (t.length === 0)
    return e.length === 0 ? void 0 : [{ domain: [...e] }];
  const n = s.device_class_domains ?? Pt, i = e.length === 0 ? [...n] : e.filter((o) => n.includes(o)), r = e.filter((o) => !n.includes(o));
  return [
    ...i.length === 0 ? [] : [{ domain: i, device_class: [...t] }],
    ...r.length === 0 ? [] : [{ domain: r }]
  ];
}
function N(s, e) {
  return e === void 0 ? {} : { [s]: e };
}
function Rt(s) {
  switch (s.type) {
    case "boolean":
      return { boolean: {} };
    case "number":
    case "integer":
      return {
        number: {
          ...N("min", s.min),
          ...N("max", s.max),
          step: s.step ?? (s.type === "integer" ? 1 : "any"),
          mode: "box",
          ...N("unit_of_measurement", s.unit)
        }
      };
    case "text":
      return { text: s.multiline === !0 ? { multiline: !0 } : {} };
    case "text_list":
      return { text: { multiple: !0 } };
    case "entity":
      return { entity: { ...N("filter", xe(s)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: s.reorder ?? !0, ...N("filter", xe(s)) } };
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
const qe = [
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
], Ut = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), Be = () => qe.filter((s) => !Ut.has(s)), Oe = ["ha-spinner", "ha-circular-progress"], It = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let Te;
function te(s = customElements) {
  const e = [...qe, ...Oe], t = Object.fromEntries(e.map((n) => [n, s.get(n) !== void 0]));
  return { loaded: t["ha-selector"], defined: t, spinner: Oe.find((n) => t[n]) };
}
const Dt = (s) => Be().every((e) => s.defined[e]) && s.spinner !== void 0, ke = (s) => new Promise((e) => setTimeout(e, s));
async function Ht(s) {
  try {
    const e = document.createElement("partial-panel-resolver");
    if (typeof e.getRoutes != "function")
      return;
    await e.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await s.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function Lt(s, e) {
  const t = te(s);
  if (Dt(t) || !It.some((r) => s.get(r) !== void 0))
    return t;
  const n = Be().filter((r) => !t.defined[r]), i = Promise.all(n.map((r) => s.whenDefined(r)));
  return await Promise.race([i, ke(e)]), te(s).loaded || (await Ht(s), await Promise.race([s.whenDefined("ha-selector"), ke(e / 2)])), te(s);
}
function jt(s = {}) {
  return Te ??= Lt(s.registry ?? customElements, s.timeout ?? 1e4), Te;
}
const G = globalThis, ae = G.ShadowRoot && (G.ShadyCSS === void 0 || G.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, ce = /* @__PURE__ */ Symbol(), Ce = /* @__PURE__ */ new WeakMap();
let We = class {
  constructor(e, t, n) {
    if (this._$cssResult$ = !0, n !== ce) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (ae && e === void 0) {
      const n = t !== void 0 && t.length === 1;
      n && (e = Ce.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && Ce.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const zt = (s) => new We(typeof s == "string" ? s : s + "", void 0, ce), Ye = (s, ...e) => {
  const t = s.length === 1 ? s[0] : e.reduce((n, i, r) => n + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + s[r + 1], s[0]);
  return new We(t, s, ce);
}, Gt = (s, e) => {
  if (ae) s.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const n = document.createElement("style"), i = G.litNonce;
    i !== void 0 && n.setAttribute("nonce", i), n.textContent = t.cssText, s.appendChild(n);
  }
}, Ne = ae ? (s) => s : (s) => s instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const n of e.cssRules) t += n.cssText;
  return zt(t);
})(s) : s;
const { is: Ft, defineProperty: Kt, getOwnPropertyDescriptor: Vt, getOwnPropertyNames: qt, getOwnPropertySymbols: Bt, getPrototypeOf: Wt } = Object, Y = globalThis, Me = Y.trustedTypes, Yt = Me ? Me.emptyScript : "", Zt = Y.reactiveElementPolyfillSupport, R = (s, e) => s, ie = { toAttribute(s, e) {
  switch (e) {
    case Boolean:
      s = s ? Yt : null;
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
} }, Ze = (s, e) => !Ft(s, e), Pe = { attribute: !0, type: String, converter: ie, reflect: !1, useDefault: !1, hasChanged: Ze };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), Y.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let O = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = Pe) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const n = /* @__PURE__ */ Symbol(), i = this.getPropertyDescriptor(e, n, t);
      i !== void 0 && Kt(this.prototype, e, i);
    }
  }
  static getPropertyDescriptor(e, t, n) {
    const { get: i, set: r } = Vt(this.prototype, e) ?? { get() {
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
    return this.elementProperties.get(e) ?? Pe;
  }
  static _$Ei() {
    if (this.hasOwnProperty(R("elementProperties"))) return;
    const e = Wt(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(R("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(R("properties"))) {
      const t = this.properties, n = [...qt(t), ...Bt(t)];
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
      for (const i of n) t.unshift(Ne(i));
    } else e !== void 0 && t.push(Ne(e));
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
    return Gt(e, this.constructor.elementStyles), e;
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
      const r = (n.converter?.toAttribute !== void 0 ? n.converter : ie).toAttribute(t, n.type);
      this._$Em = e, r == null ? this.removeAttribute(i) : this.setAttribute(i, r), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const n = this.constructor, i = n._$Eh.get(e);
    if (i !== void 0 && this._$Em !== i) {
      const r = n.getPropertyOptions(i), o = typeof r.converter == "function" ? { fromAttribute: r.converter } : r.converter?.fromAttribute !== void 0 ? r.converter : ie;
      this._$Em = i;
      const l = o.fromAttribute(t, r.type);
      this[i] = l ?? this._$Ej?.get(i) ?? l, this._$Em = null;
    }
  }
  requestUpdate(e, t, n, i = !1, r) {
    if (e !== void 0) {
      const o = this.constructor;
      if (i === !1 && (r = this[e]), n ??= o.getPropertyOptions(e), !((n.hasChanged ?? Ze)(r, t) || n.useDefault && n.reflect && r === this._$Ej?.get(e) && !this.hasAttribute(o._$Eu(e, n)))) return;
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
O.elementStyles = [], O.shadowRootOptions = { mode: "open" }, O[R("elementProperties")] = /* @__PURE__ */ new Map(), O[R("finalized")] = /* @__PURE__ */ new Map(), Zt?.({ ReactiveElement: O }), (Y.reactiveElementVersions ??= []).push("2.1.2");
const de = globalThis, Re = (s) => s, V = de.trustedTypes, Ue = V ? V.createPolicy("lit-html", { createHTML: (s) => s }) : void 0, Je = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, Xe = "?" + v, Jt = `<${Xe}>`, x = document, D = () => x.createComment(""), H = (s) => s === null || typeof s != "object" && typeof s != "function", le = Array.isArray, Xt = (s) => le(s) || typeof s?.[Symbol.iterator] == "function", se = `[ 	
\f\r]`, M = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Ie = /-->/g, De = />/g, A = RegExp(`>|${se}(?:([^\\s"'>=/]+)(${se}*=${se}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), He = /'/g, Le = /"/g, Qe = /^(?:script|style|textarea|title)$/i, Qt = (s) => (e, ...t) => ({ _$litType$: s, strings: e, values: t }), p = Qt(1), T = /* @__PURE__ */ Symbol.for("lit-noChange"), f = /* @__PURE__ */ Symbol.for("lit-nothing"), je = /* @__PURE__ */ new WeakMap(), S = x.createTreeWalker(x, 129);
function et(s, e) {
  if (!le(s) || !s.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ue !== void 0 ? Ue.createHTML(e) : e;
}
const es = (s, e) => {
  const t = s.length - 1, n = [];
  let i, r = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", o = M;
  for (let l = 0; l < t; l++) {
    const a = s[l];
    let d, c, h = -1, g = 0;
    for (; g < a.length && (o.lastIndex = g, c = o.exec(a), c !== null); ) g = o.lastIndex, o === M ? c[1] === "!--" ? o = Ie : c[1] !== void 0 ? o = De : c[2] !== void 0 ? (Qe.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : c[3] !== void 0 && (o = A) : o === A ? c[0] === ">" ? (o = i ?? M, h = -1) : c[1] === void 0 ? h = -2 : (h = o.lastIndex - c[2].length, d = c[1], o = c[3] === void 0 ? A : c[3] === '"' ? Le : He) : o === Le || o === He ? o = A : o === Ie || o === De ? o = M : (o = A, i = void 0);
    const m = o === A && s[l + 1].startsWith("/>") ? " " : "";
    r += o === M ? a + Jt : h >= 0 ? (n.push(d), a.slice(0, h) + Je + a.slice(h) + v + m) : a + v + (h === -2 ? l : m);
  }
  return [et(s, r + (s[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), n];
};
class L {
  constructor({ strings: e, _$litType$: t }, n) {
    let i;
    this.parts = [];
    let r = 0, o = 0;
    const l = e.length - 1, a = this.parts, [d, c] = es(e, t);
    if (this.el = L.createElement(d, n), S.currentNode = this.el.content, t === 2 || t === 3) {
      const h = this.el.content.firstChild;
      h.replaceWith(...h.childNodes);
    }
    for (; (i = S.nextNode()) !== null && a.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const h of i.getAttributeNames()) if (h.endsWith(Je)) {
          const g = c[o++], m = i.getAttribute(h).split(v), $ = /([.?@])?(.*)/.exec(g);
          a.push({ type: 1, index: r, name: $[2], strings: m, ctor: $[1] === "." ? ss : $[1] === "?" ? ns : $[1] === "@" ? is : Z }), i.removeAttribute(h);
        } else h.startsWith(v) && (a.push({ type: 6, index: r }), i.removeAttribute(h));
        if (Qe.test(i.tagName)) {
          const h = i.textContent.split(v), g = h.length - 1;
          if (g > 0) {
            i.textContent = V ? V.emptyScript : "";
            for (let m = 0; m < g; m++) i.append(h[m], D()), S.nextNode(), a.push({ type: 2, index: ++r });
            i.append(h[g], D());
          }
        }
      } else if (i.nodeType === 8) if (i.data === Xe) a.push({ type: 2, index: r });
      else {
        let h = -1;
        for (; (h = i.data.indexOf(v, h + 1)) !== -1; ) a.push({ type: 7, index: r }), h += v.length - 1;
      }
      r++;
    }
  }
  static createElement(e, t) {
    const n = x.createElement("template");
    return n.innerHTML = e, n;
  }
}
function k(s, e, t = s, n) {
  if (e === T) return e;
  let i = n !== void 0 ? t._$Co?.[n] : t._$Cl;
  const r = H(e) ? void 0 : e._$litDirective$;
  return i?.constructor !== r && (i?._$AO?.(!1), r === void 0 ? i = void 0 : (i = new r(s), i._$AT(s, t, n)), n !== void 0 ? (t._$Co ??= [])[n] = i : t._$Cl = i), i !== void 0 && (e = k(s, i._$AS(s, e.values), i, n)), e;
}
class ts {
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
    const { el: { content: t }, parts: n } = this._$AD, i = (e?.creationScope ?? x).importNode(t, !0);
    S.currentNode = i;
    let r = S.nextNode(), o = 0, l = 0, a = n[0];
    for (; a !== void 0; ) {
      if (o === a.index) {
        let d;
        a.type === 2 ? d = new j(r, r.nextSibling, this, e) : a.type === 1 ? d = new a.ctor(r, a.name, a.strings, this, e) : a.type === 6 && (d = new rs(r, this, e)), this._$AV.push(d), a = n[++l];
      }
      o !== a?.index && (r = S.nextNode(), o++);
    }
    return S.currentNode = x, i;
  }
  p(e) {
    let t = 0;
    for (const n of this._$AV) n !== void 0 && (n.strings !== void 0 ? (n._$AI(e, n, t), t += n.strings.length - 2) : n._$AI(e[t])), t++;
  }
}
class j {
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
    e = k(this, e, t), H(e) ? e === f || e == null || e === "" ? (this._$AH !== f && this._$AR(), this._$AH = f) : e !== this._$AH && e !== T && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : Xt(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== f && H(this._$AH) ? this._$AA.nextSibling.data = e : this.T(x.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: n } = e, i = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = L.createElement(et(n.h, n.h[0]), this.options)), n);
    if (this._$AH?._$AD === i) this._$AH.p(t);
    else {
      const r = new ts(i, this), o = r.u(this.options);
      r.p(t), this.T(o), this._$AH = r;
    }
  }
  _$AC(e) {
    let t = je.get(e.strings);
    return t === void 0 && je.set(e.strings, t = new L(e)), t;
  }
  k(e) {
    le(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let n, i = 0;
    for (const r of e) i === t.length ? t.push(n = new j(this.O(D()), this.O(D()), this, this.options)) : n = t[i], n._$AI(r), i++;
    i < t.length && (this._$AR(n && n._$AB.nextSibling, i), t.length = i);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const n = Re(e).nextSibling;
      Re(e).remove(), e = n;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}
class Z {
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
    if (r === void 0) e = k(this, e, t, 0), o = !H(e) || e !== this._$AH && e !== T, o && (this._$AH = e);
    else {
      const l = e;
      let a, d;
      for (e = r[0], a = 0; a < r.length - 1; a++) d = k(this, l[n + a], t, a), d === T && (d = this._$AH[a]), o ||= !H(d) || d !== this._$AH[a], d === f ? e = f : e !== f && (e += (d ?? "") + r[a + 1]), this._$AH[a] = d;
    }
    o && !i && this.j(e);
  }
  j(e) {
    e === f ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class ss extends Z {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === f ? void 0 : e;
  }
}
class ns extends Z {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== f);
  }
}
class is extends Z {
  constructor(e, t, n, i, r) {
    super(e, t, n, i, r), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = k(this, e, t, 0) ?? f) === T) return;
    const n = this._$AH, i = e === f && n !== f || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, r = e !== f && (n === f || i);
    i && this.element.removeEventListener(this.name, this, n), r && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class rs {
  constructor(e, t, n) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    k(this, e);
  }
}
const os = de.litHtmlPolyfillSupport;
os?.(L, j), (de.litHtmlVersions ??= []).push("3.3.3");
const as = (s, e, t) => {
  const n = t?.renderBefore ?? e;
  let i = n._$litPart$;
  if (i === void 0) {
    const r = t?.renderBefore ?? null;
    n._$litPart$ = i = new j(e.insertBefore(D(), r), r, void 0, t ?? {});
  }
  return i._$AI(s), i;
};
const he = globalThis;
class U extends O {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = as(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return T;
  }
}
U._$litElement$ = !0, U.finalized = !0, he.litElementHydrateSupport?.({ LitElement: U });
const cs = he.litElementPolyfillSupport;
cs?.({ LitElement: U });
(he.litElementVersions ??= []).push("4.2.2");
const tt = {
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
  "config.action.save": "Save",
  "config.action.saving": "Saving…",
  "config.action.discard": "Discard",
  "config.action.retry": "Retry",
  "config.notice.saved": "The configuration was saved.",
  "config.notice.unsaved": "There are unsaved changes.",
  "config.empty": "This thermostat has no auto fan.",
  "config.loading": "Loading…",
  "error.invalid_regex": "This is not a valid regular expression.",
  "error.unknown_field": "This field is not known to the integration.",
  "error.invalid_type": "This value has the wrong type.",
  "error.out_of_range": "This value is outside the allowed range.",
  "error.unauthorized": "Only an administrator may change this configuration.",
  "error.unknown": "The configuration could not be saved."
}, ds = {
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
  "config.action.save": "Enregistrer",
  "config.action.saving": "Enregistrement…",
  "config.action.discard": "Annuler",
  "config.action.retry": "Réessayer",
  "config.notice.saved": "La configuration a été enregistrée.",
  "config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
  "config.empty": "Ce thermostat n'a pas de ventilateur auto.",
  "config.loading": "Chargement…",
  "error.invalid_regex": "Ce n'est pas une expression régulière valide.",
  "error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
  "error.invalid_type": "Cette valeur n'a pas le bon type.",
  "error.out_of_range": "Cette valeur est hors de la plage autorisée.",
  "error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
  "error.unknown": "La configuration n'a pas pu être enregistrée."
}, q = kt(tt, { fr: ds }), u = q.t;
function ls(s) {
  return s in tt;
}
function F(s, e) {
  return ls(s) ? u(s) : u(e);
}
const me = class me extends U {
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
    e === void 0 || e === q.language || q.setLanguage(e).then(() => {
      this.requestUpdate();
    });
  }
};
me.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean }
};
let C = me;
const I = "auto_fan", ue = "vtherm_auto_fan_extended", hs = "auto_fan", st = "threshold.", nt = "enabled", it = "rest_mode", us = "number", fs = "select", ps = "entity", gs = "boolean", ms = "text_list", _s = `${ue}/config/get`, $s = `${ue}/config/save`;
function fe(s) {
  return s.startsWith(st);
}
function ys(s) {
  return fe(s) ? s.slice(st.length) : s;
}
const pe = "group.thresholds", ge = "group.control", rt = "group.general", vs = /* @__PURE__ */ new Set([nt, it]);
function bs(s) {
  return fe(s) ? pe : vs.has(s) ? ge : rt;
}
const ws = {
  [nt]: 0,
  [it]: 1
};
function ze(s) {
  return ws[s] ?? 0;
}
const As = {
  [ge]: "config.group.control",
  [pe]: "config.group.thresholds",
  [rt]: "config.group.general"
};
async function Es(s, e) {
  return s.callWS({
    type: _s,
    thermostat: e
  });
}
async function Ss(s, e, t) {
  return s.callWS({
    type: $s,
    thermostat: e,
    values: t
  });
}
function Ge(s) {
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
function xs(s) {
  switch (s.kind) {
    case us:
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
    case gs:
      return { type: "boolean", key: s.key };
    case ms:
      return { type: "text_list", key: s.key };
    case fs:
      return { type: "select", key: s.key, options: Os(s) };
    case ps:
      return {
        type: "entity",
        key: s.key,
        ...s.domains === void 0 ? {} : { domains: s.domains }
      };
    default:
      return { type: "text", key: s.key };
  }
}
function Os(s) {
  return (s.options ?? []).map((e) => ({ value: e, label: e }));
}
function Ts(s) {
  return Rt(xs(s));
}
function ks(s) {
  if (fe(s.key))
    return u("config.threshold.label", { mode: ys(s.key) });
  const e = `config.field.${s.key}`;
  return F(e, "config.title");
}
function Cs(s, e) {
  return Array.isArray(s) && Array.isArray(e) ? s.length === e.length && s.every((t, n) => t === e[n]) : s === e;
}
function Ns(s, e) {
  if (s.kind !== "number")
    return e === void 0 ? null : e;
  if (e === "" || e === void 0 || e === null)
    return null;
  const t = typeof e == "number" ? e : Number(e);
  return Number.isFinite(t) ? Number.isInteger(s.step) ? Math.round(t) : t : null;
}
const B = class B extends C {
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
    for (const [t, n] of Object.entries(this._draft))
      n !== void 0 && !Cs(n, this._values[t]) && (e[t] = n);
    return e;
  }
  get _dirty() {
    return Object.keys(this._changes).length > 0;
  }
  async _load() {
    const e = this.hass;
    if (e !== void 0) {
      try {
        const t = await Es(e, this._target);
        this._apply(t), this._notice = void 0, this._loadError = void 0;
      } catch (t) {
        this._loadError = F(
          `error.${Ge(t) ?? ""}`,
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
        const n = await Ss(e, this._target, t);
        this._afterSave(n);
      } catch (n) {
        this._notice = {
          kind: "error",
          text: F(`error.${Ge(n) ?? ""}`, "error.unknown")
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
      const r = bs(i.key), o = t.get(r);
      o === void 0 ? t.set(r, [i]) : o.push(i);
    }
    const n = [ge, pe, ...t.keys()].filter(
      (i, r, o) => t.has(i) && o.indexOf(i) === r
    );
    return p`${n.map((i) => {
      const o = (t.get(i) ?? []).slice().sort((l, a) => ze(l.key) - ze(a.key));
      return this._renderGroup(i, o);
    })}`;
  }
  _renderGroup(e, t) {
    const n = As[e];
    return p`
            ${n === void 0 ? f : p`<h3>${u(n)}</h3>`}
            <div class="fields">${t.map((i) => this._renderField(i))}</div>
        `;
  }
  /**
   * Draw one editable field.
   *
   * `.required` is bound explicitly because `ha-selector` defaults it to
   * `true`: left unbound, every field would be drawn with a required marker,
   * and Home Assistant's picker also hides its clear button while a field is
   * required, which would make a stored value impossible to remove here.
   * Nothing in this card is required — a value the integration refuses is
   * answered by the save, not by the control.
   */
  _renderField(e) {
    const t = this._errors[e.key], n = this._draft[e.key];
    return p`
            <div class="field">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${Ts(e)}
                    .value=${n}
                    .label=${ks(e)}
                    .disabled=${this._busy}
                    .required=${!1}
                    @value-changed=${(i) => this._onFieldChanged(e, i.detail.value)}
                ></ha-selector>
                ${t === void 0 ? f : p`<span class="error">${F(`error.${t}`, "error.unknown")}</span>`}
            </div>
        `;
  }
  _onFieldChanged(e, t) {
    if (this._draft = { ...this._draft, [e.key]: Ns(e, t) }, this._errors[e.key] !== void 0) {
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
B.properties = {
  ...C.properties,
  thermostatId: { attribute: !1, type: String }
}, B.styles = Ye`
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
let re = B;
function J(s, e) {
  try {
    return Mt(s, e);
  } catch {
    return { deviceId: void 0, entities: [], climate: void 0, byKey: {} };
  }
}
function Ms(s, e) {
  return J(s, e).climate;
}
function Ps(s, e) {
  return e === "" ? !1 : J(s, e).entities.some(
    (t) => t.platform === ue
  );
}
function Fe(s) {
  const e = s?.[hs];
  if (!(typeof e != "object" || e === null || Array.isArray(e)))
    return e;
}
function ot(s, e) {
  const { entities: t, climate: n } = J(s, e);
  if (n !== void 0) {
    const i = Fe(s.states[n]?.attributes);
    if (i !== void 0)
      return i;
  }
  for (const i of t) {
    if (i.entityId === n)
      continue;
    const r = Fe(s.states[i.entityId]?.attributes);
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
function z(s) {
  return typeof s == "string" && s !== "" ? s : void 0;
}
function Rs(s) {
  return typeof s == "boolean" ? s : void 0;
}
function Us(s) {
  const e = s?.thresholds;
  if (typeof e != "object" || e === null)
    return {};
  const t = {};
  for (const [n, i] of Object.entries(e))
    t[n] = E(i);
  return t;
}
function Is(s, e) {
  const t = ot(s, e);
  if (t !== void 0)
    return {
      enabled: Rs(t.enabled),
      currentTemperature: E(t.current_temperature),
      targetTemperature: E(t.target_temperature),
      currentGap: E(t.current_gap),
      selectedFanMode: z(t.selected_fan_mode),
      sentFanMode: z(t.sent_fan_mode),
      restMode: z(t.rest_mode),
      thresholds: Us(t),
      effectiveHysteresis: E(t.effective_hysteresis),
      effectiveMinDelay: E(t.effective_min_delay),
      withheldFanMode: z(t.withheld_fan_mode),
      withheldRemainingSeconds: E(t.withheld_remaining_seconds)
    };
}
function Ke(s, e) {
  return e === "" ? !1 : ot(s, e) !== void 0 ? !0 : Ps(s, e);
}
function Ve(s, e) {
  const t = J(s, e).deviceId, n = t === void 0 ? void 0 : s.devices?.[t]?.name;
  if (typeof n == "string" && n !== "")
    return n;
  const i = Ms(s, e), r = i === void 0 ? void 0 : s.states[i]?.attributes.friendly_name;
  return typeof r == "string" && r !== "" ? r : e;
}
const P = "—";
function Ds(s) {
  return Object.entries(s).filter(
    (e) => e[1] !== void 0
  );
}
const W = class W extends C {
  constructor() {
    super(), this.thermostatId = "";
  }
  render() {
    const e = this.hass;
    if (e === void 0 || this.thermostatId === "")
      return f;
    const t = Is(e, this.thermostatId);
    return t === void 0 ? this._renderUnavailable(e) : p`
            <h2>${u("widget.title")}</h2>
            <p class="subtitle">${Ve(e, this.thermostatId)}</p>
            ${this._renderBody(t)}
        `;
  }
  _renderUnavailable(e) {
    return p`
            <h2>${u("widget.title")}</h2>
            <p class="subtitle">${Ve(e, this.thermostatId)}</p>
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
                            ${e.selectedFanMode ?? P}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.sent")}</th>
                        <td class="value ${e.sentFanMode === void 0 ? "missing" : ""}">
                            ${e.sentFanMode ?? P}
                        </td>
                    </tr>
                    ${this._renderWithheld(e)}
                    <tr>
                        <th scope="row">${u("widget.rest")}</th>
                        <td class="value ${e.restMode === void 0 ? "missing" : ""}">
                            ${e.restMode ?? P}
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
    const t = Ds(e.thresholds);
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
      return P;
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
    return e === void 0 ? P : `${Number.isInteger(e) ? e : e.toFixed(1)} min`;
  }
  _renderSeconds(e) {
    return u("widget.withheld_wait", { seconds: String(e) });
  }
  _classOf(e) {
    return e === void 0 ? "missing" : "";
  }
};
W.properties = {
  ...C.properties,
  thermostatId: { attribute: !1, type: String }
}, W.styles = Ye`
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
let oe = W;
const at = `${I}-widget`, ct = `${I}-config-card`;
function dt(s, e) {
  customElements.get(s) === void 0 && customElements.define(s, e);
}
dt(at, oe);
dt(ct, re);
jt();
St({
  id: I,
  translations: q,
  contributions: {
    thermostat_widget: [
      {
        id: `${I}.widget.overview`,
        component: at,
        size: { columns: 1 },
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => Ke(s, e)
      }
    ],
    thermostat_config: [
      {
        id: `${I}.config.auto_fan`,
        component: ct,
        title: "contribution.card.title",
        icon: "mdi:fan-auto",
        group: Ct.features,
        // The card owns its cycle: the dashboard cannot write our fields,
        // so it must draw no save bar of its own.
        save_actions: "component",
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => Ke(s, e)
      }
    ]
  }
});
