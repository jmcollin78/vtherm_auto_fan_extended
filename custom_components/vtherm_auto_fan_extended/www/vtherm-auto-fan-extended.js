const _e = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], ot = [1, 2, 3, "full"], at = [1, 2, 3];
class ct extends Error {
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
const lt = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], dt = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], J = ["first", "last", "before", "after", "replace", "remove"], ht = ["order", "priority", "position", "weight"];
function b(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function w(s) {
  return typeof s == "string" && s.trim() !== "";
}
function _(s) {
  return typeof s == "string" ? JSON.stringify(s) : String(s);
}
function ut(s, e, t) {
  if (!b(s))
    return t.push({ path: e, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const n = Object.keys(s), i = n.filter((a) => !J.includes(a));
  for (const a of i)
    t.push({ path: `${e}.${a}`, message: `Unknown placement form '${a}', expected one of ${J.join(", ")}. A numeric order is not supported` });
  const r = n.filter((a) => J.includes(a));
  if (r.length !== 1)
    return t.push({ path: e, message: `A placement has exactly one form, found ${r.length === 0 ? "none" : r.join(" and ")}` }), !1;
  const o = r[0], d = s[o];
  return (o === "first" || o === "last") && d !== !0 ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be true, got ${_(d)}` }), !1) : o !== "first" && o !== "last" && !w(d) ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be the identifier of a contribution, got ${_(d)}` }), !1) : i.length === 0;
}
function $e(s, e, t, n) {
  e in s && !w(s[e]) && n.push({ path: `${t}.${e}`, message: `'${e}' must be a non-empty string, got ${_(s[e])}` });
}
function X(s, e, t, n, i) {
  w(s[e]) || n.push({ path: `${t}.${e}`, message: `'${e}' is required: ${i}` });
}
const G = ["general_config", "thermostat_config"];
function ft(s, e, t, n) {
  G.includes(s) ? e !== "component" && e !== "dashboard" && n.push({ path: t, message: `'save_actions' must be "component" or "dashboard", got ${_(e)}` }) : n.push({ path: t, message: `'save_actions' is only accepted by the contributions of ${G.join(" and ")}` });
}
function ye(s, e, t, n, i) {
  G.includes(s) ? i !== void 0 && n.push({ path: `${t}.${e}`, message: i }) : n.push({ path: `${t}.${e}`, message: `'${e}' is only accepted by the contributions of ${G.join(" and ")}` });
}
const ve = ["global_widget", "thermostat_widget"], be = ["columns", "rows"];
function pt(s, e, t, n) {
  if (!ve.includes(s)) {
    n.push({ path: t, message: `'size' is only accepted by the contributions of ${ve.join(" and ")}` });
    return;
  }
  if (!b(e)) {
    n.push({ path: t, message: `'size' must be an object with 'columns' and 'rows', got ${_(e)}` });
    return;
  }
  for (const i of Object.keys(e).filter((r) => !be.includes(r)))
    n.push({ path: `${t}.${i}`, message: `Unknown key '${i}' of 'size', expected ${be.join(" or ")}` });
  "columns" in e && !ot.includes(e.columns) && n.push({ path: `${t}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${_(e.columns)}` }), "rows" in e && !at.includes(e.rows) && n.push({ path: `${t}.rows`, message: `'rows' must be 1, 2 or 3, got ${_(e.rows)}` });
}
function gt(s, e, t, n, i) {
  if (!b(t)) {
    i.push({ path: n, message: "A contribution must be an object" });
    return;
  }
  const r = `${s}.`, o = t.id;
  w(o) ? (!o.startsWith(r) || o.length === r.length) && i.push({ path: `${n}.id`, message: `The identifier ${_(o)} must start with the identifier of the plugin and a dot, followed by a name (${r}<name>)` }) : i.push({ path: `${n}.id`, message: "'id' is required and must be a non-empty string" });
  for (const a of ht)
    a in t && i.push({ path: `${n}.${a}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let d = !1;
  return "placement" in t && (ut(t.placement, `${n}.placement`, i), d = b(t.placement) && "remove" in t.placement), "on_missing" in t && t.on_missing !== "last" && t.on_missing !== "skip" && i.push({ path: `${n}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${_(t.on_missing)}` }), "visible" in t && typeof t.visible != "function" && i.push({ path: `${n}.visible`, message: "'visible' must be a function" }), d || (lt.includes(e) && X(t, "title", n, i, "the key of the title in the translation catalog of the plugin"), dt.includes(e) && X(t, "component", n, i, "the tag name of the custom element"), e === "tab_page" && X(t, "tab", n, i, "the identifier of the top tab where the entry is shown"), e === "top_tab" && "zone" in t && t.zone !== "start" && t.zone !== "end" && i.push({ path: `${n}.zone`, message: `'zone' must be "start" or "end", got ${_(t.zone)}` }), "save_actions" in t && ft(e, t.save_actions, `${n}.save_actions`, i), "status" in t && ye(e, "status", n, i, typeof t.status == "function" ? void 0 : "'status' must be a function"), "feature" in t && ye(e, "feature", n, i, w(t.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in t && pt(e, t.size, `${n}.size`, i), $e(t, "icon", n, i), $e(t, "group", n, i)), w(o) ? o : void 0;
}
function mt(s) {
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
    if (!_e.includes(r)) {
      e.push({ path: `contributions.${r}`, message: `Unknown hook '${r}', expected one of ${_e.join(", ")}` });
      continue;
    }
    if (!Array.isArray(o)) {
      e.push({ path: `contributions.${r}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const d = /* @__PURE__ */ new Map();
    o.forEach((a, l) => {
      const c = `contributions.${r}[${l}]`, h = gt(w(t) ? t : "", r, a, c, e);
      if (h !== void 0) {
        const g = d.get(h);
        g !== void 0 ? e.push({ path: `${c}.id`, message: `The identifier ${_(h)} is already used by contributions.${r}[${g}]` }) : d.set(h, l);
      }
    });
  }
  return e;
}
function _t(s) {
  const e = mt(s);
  if (e.length > 0)
    throw new ct(e);
}
class $t extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const yt = "VThermUiPluginRegistry";
function vt() {
  const s = globalThis[yt];
  if (s === void 0)
    throw new $t();
  return s;
}
function bt(s) {
  _t(s), vt().register(s);
}
function se(s) {
  return s.trim().toLowerCase().replace(/_/g, "-");
}
function we(s) {
  const e = se(s), t = e.split("-")[0] ?? e;
  return [...new Set([e, t, "en"].filter((n) => n !== ""))];
}
function wt(s) {
  return typeof s == "function";
}
function At(s) {
  const e = Object.keys(s), t = s.default, n = Object.prototype.toString.call(s) === "[object Module]" && "default" in s, i = e.length === 1 && e[0] === "default" && typeof t == "object" && t !== null && typeof t.other != "string";
  return n || i ? t : s;
}
function Et(s, e, t) {
  const n = new Intl.PluralRules(e).select(t);
  return s[n] ?? s.other;
}
function xt(s, e = {}) {
  const t = /* @__PURE__ */ new Map([["en", s]]), n = /* @__PURE__ */ new Map();
  for (const [l, c] of Object.entries(e))
    wt(c) ? n.set(se(l), c) : t.set(se(l), c);
  const i = [], r = /* @__PURE__ */ new Set();
  let o = "en";
  const d = (l) => {
    const c = `${l.code}|${l.language}|${l.key}|${l.detail ?? ""}`;
    r.has(c) || (r.add(c), i.push(l));
  }, a = (l, c, h = {}) => {
    const g = we(l);
    for (const m of g) {
      const $ = t.get(m)?.[c];
      if ($ === void 0)
        continue;
      m === "en" && g.some((y) => y !== "en" && t.has(y)) && d({ code: "fallback", language: l, key: c });
      let Y;
      if (typeof $ == "string")
        Y = $;
      else {
        const y = h.count;
        typeof y != "number" && d({ code: "missing_param", language: l, key: c, detail: "count" }), Y = Et($, m, typeof y == "number" ? y : Number.NaN);
      }
      return Y.replace(/\{(\w+)\}/g, (y, ge) => {
        const me = h[ge];
        return me === void 0 ? (d({ code: "missing_param", language: l, key: c, detail: ge }), y) : String(me);
      });
    }
    return d({ code: "missing_key", language: l, key: c }), c;
  };
  return {
    english: s,
    catalogs: e,
    t: (l, c) => a(o, l, c),
    get language() {
      return o;
    },
    async setLanguage(l) {
      o = l, await Promise.all(we(l).filter((c) => n.has(c) && !t.has(c)).map(async (c) => {
        try {
          const h = await n.get(c)();
          t.set(c, At(h));
        } catch (h) {
          n.delete(c), d({ code: "load_failed", language: c, key: "", detail: h instanceof Error ? h.message : String(h) });
        }
      }));
    },
    resolve: a,
    get warnings() {
      return i;
    }
  };
}
const St = {
  features: "core:features"
}, Ot = "versatile_thermostat", Ae = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function Tt(s, e) {
  const t = s.devices, n = s.entities;
  if (t === void 0 || n === void 0 || typeof e != "string" || e === "")
    return Ae;
  const i = Object.values(t).find((a) => (a.identifiers ?? []).some((l) => l[0] === Ot && l[1] === e));
  if (i === void 0)
    return Ae;
  const r = [], o = {};
  let d;
  for (const a of Object.values(n)) {
    if (a.device_id !== i.id)
      continue;
    const l = a.entity_id.slice(0, Math.max(0, a.entity_id.indexOf("."))), c = typeof a.translation_key == "string" && a.translation_key !== "" ? a.translation_key : void 0;
    r.push({ entityId: a.entity_id, domain: l, translationKey: c, platform: a.platform }), c !== void 0 && !(c in o) && (o[c] = a.entity_id), l === "climate" && d === void 0 && (d = a.entity_id);
  }
  return { deviceId: i.id, entities: r, climate: d, byKey: o };
}
const kt = ["sensor", "binary_sensor"];
function Ee(s) {
  const e = s.domains ?? [], t = s.device_classes ?? [];
  if (t.length === 0)
    return e.length === 0 ? void 0 : [{ domain: [...e] }];
  const n = s.device_class_domains ?? kt, i = e.length === 0 ? [...n] : e.filter((o) => n.includes(o)), r = e.filter((o) => !n.includes(o));
  return [
    ...i.length === 0 ? [] : [{ domain: i, device_class: [...t] }],
    ...r.length === 0 ? [] : [{ domain: r }]
  ];
}
function C(s, e) {
  return e === void 0 ? {} : { [s]: e };
}
function Ct(s) {
  switch (s.type) {
    case "boolean":
      return { boolean: {} };
    case "number":
    case "integer":
      return {
        number: {
          ...C("min", s.min),
          ...C("max", s.max),
          step: s.step ?? (s.type === "integer" ? 1 : "any"),
          mode: "box",
          ...C("unit_of_measurement", s.unit)
        }
      };
    case "text":
      return { text: s.multiline === !0 ? { multiline: !0 } : {} };
    case "text_list":
      return { text: { multiple: !0 } };
    case "entity":
      return { entity: { ...C("filter", Ee(s)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: s.reorder ?? !0, ...C("filter", Ee(s)) } };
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
const Ve = [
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
], Nt = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), qe = () => Ve.filter((s) => !Nt.has(s)), xe = ["ha-spinner", "ha-circular-progress"], Pt = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let Se;
function Q(s = customElements) {
  const e = [...Ve, ...xe], t = Object.fromEntries(e.map((n) => [n, s.get(n) !== void 0]));
  return { loaded: t["ha-selector"], defined: t, spinner: xe.find((n) => t[n]) };
}
const Mt = (s) => qe().every((e) => s.defined[e]) && s.spinner !== void 0, Oe = (s) => new Promise((e) => setTimeout(e, s));
async function Rt(s) {
  try {
    const e = document.createElement("partial-panel-resolver");
    if (typeof e.getRoutes != "function")
      return;
    await e.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await s.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function Ut(s, e) {
  const t = Q(s);
  if (Mt(t) || !Pt.some((r) => s.get(r) !== void 0))
    return t;
  const n = qe().filter((r) => !t.defined[r]), i = Promise.all(n.map((r) => s.whenDefined(r)));
  return await Promise.race([i, Oe(e)]), Q(s).loaded || (await Rt(s), await Promise.race([s.whenDefined("ha-selector"), Oe(e / 2)])), Q(s);
}
function It(s = {}) {
  return Se ??= Ut(s.registry ?? customElements, s.timeout ?? 1e4), Se;
}
const D = globalThis, oe = D.ShadowRoot && (D.ShadyCSS === void 0 || D.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, ae = /* @__PURE__ */ Symbol(), Te = /* @__PURE__ */ new WeakMap();
let Fe = class {
  constructor(e, t, n) {
    if (this._$cssResult$ = !0, n !== ae) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (oe && e === void 0) {
      const n = t !== void 0 && t.length === 1;
      n && (e = Te.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && Te.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const jt = (s) => new Fe(typeof s == "string" ? s : s + "", void 0, ae), Be = (s, ...e) => {
  const t = s.length === 1 ? s[0] : e.reduce((n, i, r) => n + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + s[r + 1], s[0]);
  return new Fe(t, s, ae);
}, Ht = (s, e) => {
  if (oe) s.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const n = document.createElement("style"), i = D.litNonce;
    i !== void 0 && n.setAttribute("nonce", i), n.textContent = t.cssText, s.appendChild(n);
  }
}, ke = oe ? (s) => s : (s) => s instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const n of e.cssRules) t += n.cssText;
  return jt(t);
})(s) : s;
const { is: Lt, defineProperty: Dt, getOwnPropertyDescriptor: zt, getOwnPropertyNames: Gt, getOwnPropertySymbols: Vt, getPrototypeOf: qt } = Object, K = globalThis, Ce = K.trustedTypes, Ft = Ce ? Ce.emptyScript : "", Bt = K.reactiveElementPolyfillSupport, M = (s, e) => s, ne = { toAttribute(s, e) {
  switch (e) {
    case Boolean:
      s = s ? Ft : null;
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
} }, Ke = (s, e) => !Lt(s, e), Ne = { attribute: !0, type: String, converter: ne, reflect: !1, useDefault: !1, hasChanged: Ke };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), K.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let S = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = Ne) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const n = /* @__PURE__ */ Symbol(), i = this.getPropertyDescriptor(e, n, t);
      i !== void 0 && Dt(this.prototype, e, i);
    }
  }
  static getPropertyDescriptor(e, t, n) {
    const { get: i, set: r } = zt(this.prototype, e) ?? { get() {
      return this[t];
    }, set(o) {
      this[t] = o;
    } };
    return { get: i, set(o) {
      const d = i?.call(this);
      r?.call(this, o), this.requestUpdate(e, d, n);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(e) {
    return this.elementProperties.get(e) ?? Ne;
  }
  static _$Ei() {
    if (this.hasOwnProperty(M("elementProperties"))) return;
    const e = qt(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(M("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(M("properties"))) {
      const t = this.properties, n = [...Gt(t), ...Vt(t)];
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
      for (const i of n) t.unshift(ke(i));
    } else e !== void 0 && t.push(ke(e));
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
    return Ht(e, this.constructor.elementStyles), e;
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
      const r = (n.converter?.toAttribute !== void 0 ? n.converter : ne).toAttribute(t, n.type);
      this._$Em = e, r == null ? this.removeAttribute(i) : this.setAttribute(i, r), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const n = this.constructor, i = n._$Eh.get(e);
    if (i !== void 0 && this._$Em !== i) {
      const r = n.getPropertyOptions(i), o = typeof r.converter == "function" ? { fromAttribute: r.converter } : r.converter?.fromAttribute !== void 0 ? r.converter : ne;
      this._$Em = i;
      const d = o.fromAttribute(t, r.type);
      this[i] = d ?? this._$Ej?.get(i) ?? d, this._$Em = null;
    }
  }
  requestUpdate(e, t, n, i = !1, r) {
    if (e !== void 0) {
      const o = this.constructor;
      if (i === !1 && (r = this[e]), n ??= o.getPropertyOptions(e), !((n.hasChanged ?? Ke)(r, t) || n.useDefault && n.reflect && r === this._$Ej?.get(e) && !this.hasAttribute(o._$Eu(e, n)))) return;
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
        const { wrapped: o } = r, d = this[i];
        o !== !0 || this._$AL.has(i) || d === void 0 || this.C(i, void 0, r, d);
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
S.elementStyles = [], S.shadowRootOptions = { mode: "open" }, S[M("elementProperties")] = /* @__PURE__ */ new Map(), S[M("finalized")] = /* @__PURE__ */ new Map(), Bt?.({ ReactiveElement: S }), (K.reactiveElementVersions ??= []).push("2.1.2");
const ce = globalThis, Pe = (s) => s, V = ce.trustedTypes, Me = V ? V.createPolicy("lit-html", { createHTML: (s) => s }) : void 0, We = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, Ze = "?" + v, Kt = `<${Ze}>`, x = document, I = () => x.createComment(""), j = (s) => s === null || typeof s != "object" && typeof s != "function", le = Array.isArray, Wt = (s) => le(s) || typeof s?.[Symbol.iterator] == "function", ee = `[ 	
\f\r]`, N = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Re = /-->/g, Ue = />/g, A = RegExp(`>|${ee}(?:([^\\s"'>=/]+)(${ee}*=${ee}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Ie = /'/g, je = /"/g, Ye = /^(?:script|style|textarea|title)$/i, Zt = (s) => (e, ...t) => ({ _$litType$: s, strings: e, values: t }), p = Zt(1), O = /* @__PURE__ */ Symbol.for("lit-noChange"), u = /* @__PURE__ */ Symbol.for("lit-nothing"), He = /* @__PURE__ */ new WeakMap(), E = x.createTreeWalker(x, 129);
function Je(s, e) {
  if (!le(s) || !s.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Me !== void 0 ? Me.createHTML(e) : e;
}
const Yt = (s, e) => {
  const t = s.length - 1, n = [];
  let i, r = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", o = N;
  for (let d = 0; d < t; d++) {
    const a = s[d];
    let l, c, h = -1, g = 0;
    for (; g < a.length && (o.lastIndex = g, c = o.exec(a), c !== null); ) g = o.lastIndex, o === N ? c[1] === "!--" ? o = Re : c[1] !== void 0 ? o = Ue : c[2] !== void 0 ? (Ye.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : c[3] !== void 0 && (o = A) : o === A ? c[0] === ">" ? (o = i ?? N, h = -1) : c[1] === void 0 ? h = -2 : (h = o.lastIndex - c[2].length, l = c[1], o = c[3] === void 0 ? A : c[3] === '"' ? je : Ie) : o === je || o === Ie ? o = A : o === Re || o === Ue ? o = N : (o = A, i = void 0);
    const m = o === A && s[d + 1].startsWith("/>") ? " " : "";
    r += o === N ? a + Kt : h >= 0 ? (n.push(l), a.slice(0, h) + We + a.slice(h) + v + m) : a + v + (h === -2 ? d : m);
  }
  return [Je(s, r + (s[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), n];
};
class H {
  constructor({ strings: e, _$litType$: t }, n) {
    let i;
    this.parts = [];
    let r = 0, o = 0;
    const d = e.length - 1, a = this.parts, [l, c] = Yt(e, t);
    if (this.el = H.createElement(l, n), E.currentNode = this.el.content, t === 2 || t === 3) {
      const h = this.el.content.firstChild;
      h.replaceWith(...h.childNodes);
    }
    for (; (i = E.nextNode()) !== null && a.length < d; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const h of i.getAttributeNames()) if (h.endsWith(We)) {
          const g = c[o++], m = i.getAttribute(h).split(v), $ = /([.?@])?(.*)/.exec(g);
          a.push({ type: 1, index: r, name: $[2], strings: m, ctor: $[1] === "." ? Xt : $[1] === "?" ? Qt : $[1] === "@" ? es : W }), i.removeAttribute(h);
        } else h.startsWith(v) && (a.push({ type: 6, index: r }), i.removeAttribute(h));
        if (Ye.test(i.tagName)) {
          const h = i.textContent.split(v), g = h.length - 1;
          if (g > 0) {
            i.textContent = V ? V.emptyScript : "";
            for (let m = 0; m < g; m++) i.append(h[m], I()), E.nextNode(), a.push({ type: 2, index: ++r });
            i.append(h[g], I());
          }
        }
      } else if (i.nodeType === 8) if (i.data === Ze) a.push({ type: 2, index: r });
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
function T(s, e, t = s, n) {
  if (e === O) return e;
  let i = n !== void 0 ? t._$Co?.[n] : t._$Cl;
  const r = j(e) ? void 0 : e._$litDirective$;
  return i?.constructor !== r && (i?._$AO?.(!1), r === void 0 ? i = void 0 : (i = new r(s), i._$AT(s, t, n)), n !== void 0 ? (t._$Co ??= [])[n] = i : t._$Cl = i), i !== void 0 && (e = T(s, i._$AS(s, e.values), i, n)), e;
}
class Jt {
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
    E.currentNode = i;
    let r = E.nextNode(), o = 0, d = 0, a = n[0];
    for (; a !== void 0; ) {
      if (o === a.index) {
        let l;
        a.type === 2 ? l = new L(r, r.nextSibling, this, e) : a.type === 1 ? l = new a.ctor(r, a.name, a.strings, this, e) : a.type === 6 && (l = new ts(r, this, e)), this._$AV.push(l), a = n[++d];
      }
      o !== a?.index && (r = E.nextNode(), o++);
    }
    return E.currentNode = x, i;
  }
  p(e) {
    let t = 0;
    for (const n of this._$AV) n !== void 0 && (n.strings !== void 0 ? (n._$AI(e, n, t), t += n.strings.length - 2) : n._$AI(e[t])), t++;
  }
}
class L {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(e, t, n, i) {
    this.type = 2, this._$AH = u, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = i, this._$Cv = i?.isConnected ?? !0;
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
    e = T(this, e, t), j(e) ? e === u || e == null || e === "" ? (this._$AH !== u && this._$AR(), this._$AH = u) : e !== this._$AH && e !== O && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : Wt(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== u && j(this._$AH) ? this._$AA.nextSibling.data = e : this.T(x.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: n } = e, i = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = H.createElement(Je(n.h, n.h[0]), this.options)), n);
    if (this._$AH?._$AD === i) this._$AH.p(t);
    else {
      const r = new Jt(i, this), o = r.u(this.options);
      r.p(t), this.T(o), this._$AH = r;
    }
  }
  _$AC(e) {
    let t = He.get(e.strings);
    return t === void 0 && He.set(e.strings, t = new H(e)), t;
  }
  k(e) {
    le(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let n, i = 0;
    for (const r of e) i === t.length ? t.push(n = new L(this.O(I()), this.O(I()), this, this.options)) : n = t[i], n._$AI(r), i++;
    i < t.length && (this._$AR(n && n._$AB.nextSibling, i), t.length = i);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const n = Pe(e).nextSibling;
      Pe(e).remove(), e = n;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}
class W {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(e, t, n, i, r) {
    this.type = 1, this._$AH = u, this._$AN = void 0, this.element = e, this.name = t, this._$AM = i, this.options = r, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(new String()), this.strings = n) : this._$AH = u;
  }
  _$AI(e, t = this, n, i) {
    const r = this.strings;
    let o = !1;
    if (r === void 0) e = T(this, e, t, 0), o = !j(e) || e !== this._$AH && e !== O, o && (this._$AH = e);
    else {
      const d = e;
      let a, l;
      for (e = r[0], a = 0; a < r.length - 1; a++) l = T(this, d[n + a], t, a), l === O && (l = this._$AH[a]), o ||= !j(l) || l !== this._$AH[a], l === u ? e = u : e !== u && (e += (l ?? "") + r[a + 1]), this._$AH[a] = l;
    }
    o && !i && this.j(e);
  }
  j(e) {
    e === u ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class Xt extends W {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === u ? void 0 : e;
  }
}
class Qt extends W {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== u);
  }
}
class es extends W {
  constructor(e, t, n, i, r) {
    super(e, t, n, i, r), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = T(this, e, t, 0) ?? u) === O) return;
    const n = this._$AH, i = e === u && n !== u || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, r = e !== u && (n === u || i);
    i && this.element.removeEventListener(this.name, this, n), r && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class ts {
  constructor(e, t, n) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    T(this, e);
  }
}
const ss = ce.litHtmlPolyfillSupport;
ss?.(H, L), (ce.litHtmlVersions ??= []).push("3.3.3");
const ns = (s, e, t) => {
  const n = t?.renderBefore ?? e;
  let i = n._$litPart$;
  if (i === void 0) {
    const r = t?.renderBefore ?? null;
    n._$litPart$ = i = new L(e.insertBefore(I(), r), r, void 0, t ?? {});
  }
  return i._$AI(s), i;
};
const de = globalThis;
class R extends S {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = ns(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return O;
  }
}
R._$litElement$ = !0, R.finalized = !0, de.litElementHydrateSupport?.({ LitElement: R });
const is = de.litElementPolyfillSupport;
is?.({ LitElement: R });
(de.litElementVersions ??= []).push("4.2.2");
const Xe = {
  "contribution.widget.title": "Auto fan",
  "contribution.card.title": "Auto fan",
  "contribution.card.icon": "Auto fan",
  "widget.title": "Auto fan",
  "widget.disabled": "The auto fan is switched off.",
  "widget.waiting": "No evaluation yet.",
  "widget.gap": "Gap",
  "widget.selected": "Selected mode",
  "widget.sent": "Sent mode",
  "widget.rest": "Rest mode",
  "widget.thresholds": "Thresholds",
  "widget.inactive": "inactive",
  "config.title": "Auto fan",
  "config.group.thresholds": "Thresholds",
  "config.group.general": "Settings",
  "config.threshold.label": "Threshold “{mode}”",
  "config.field.enabled": "Enable the auto fan",
  "config.field.rest_mode": "Rest mode",
  "config.field.exclusion_patterns": "Exclusion patterns",
  "config.field.exclusion_patterns.help": "One regular expression per line. A fan mode whose name matches one of them is not activated.",
  "config.field.threshold.help": "The gap above which this fan mode is selected. Zero means the mode never participates.",
  "config.action.save": "Save",
  "config.action.saving": "Saving…",
  "config.action.discard": "Discard",
  "config.action.reload": "Reload",
  "config.action.retry": "Retry",
  "config.notice.saved": "The configuration was saved.",
  "config.notice.unsaved": "There are unsaved changes.",
  "config.empty": "This thermostat has no auto fan.",
  "config.loading": "Loading…",
  "config.unavailable": "The configuration could not be read.",
  "error.invalid_regex": "This is not a valid regular expression.",
  "error.unknown_field": "This field is not known to the integration.",
  "error.invalid_type": "This value has the wrong type.",
  "error.out_of_range": "This value is outside the allowed range.",
  "error.unauthorized": "Only an administrator may change this configuration.",
  "error.unknown": "The configuration could not be saved."
}, rs = {
  "contribution.widget.title": "Ventilateur auto",
  "contribution.card.title": "Ventilateur auto",
  "contribution.card.icon": "Ventilateur auto",
  "widget.title": "Ventilateur auto",
  "widget.disabled": "Le ventilateur auto est désactivé.",
  "widget.waiting": "Aucune évaluation pour l'instant.",
  "widget.gap": "Écart",
  "widget.selected": "Mode retenu",
  "widget.sent": "Mode envoyé",
  "widget.rest": "Mode de repos",
  "widget.thresholds": "Seuils",
  "widget.inactive": "inactif",
  "config.title": "Ventilateur auto",
  "config.group.thresholds": "Seuils",
  "config.group.general": "Réglages",
  "config.threshold.label": "Seuil « {mode} »",
  "config.field.enabled": "Activer le ventilateur auto",
  "config.field.rest_mode": "Mode de repos",
  "config.field.exclusion_patterns": "Motifs d'exclusion",
  "config.field.exclusion_patterns.help": "Une expression régulière par ligne. Un mode dont le nom correspond à l'un de ces motifs n'est pas activé.",
  "config.field.threshold.help": "L'écart au-delà duquel ce mode est retenu. Zéro signifie que le mode ne participe jamais.",
  "config.action.save": "Enregistrer",
  "config.action.saving": "Enregistrement…",
  "config.action.discard": "Annuler",
  "config.action.reload": "Recharger",
  "config.action.retry": "Réessayer",
  "config.notice.saved": "La configuration a été enregistrée.",
  "config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
  "config.empty": "Ce thermostat n'a pas de ventilateur auto.",
  "config.loading": "Chargement…",
  "config.unavailable": "La configuration n'a pas pu être lue.",
  "error.invalid_regex": "Ce n'est pas une expression régulière valide.",
  "error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
  "error.invalid_type": "Cette valeur n'a pas le bon type.",
  "error.out_of_range": "Cette valeur est hors de la plage autorisée.",
  "error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
  "error.unknown": "La configuration n'a pas pu être enregistrée."
}, q = xt(Xe, { fr: rs }), f = q.t;
function os(s) {
  return s in Xe;
}
function z(s, e) {
  return os(s) ? f(s) : f(e);
}
const pe = class pe extends R {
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
pe.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean }
};
let k = pe;
const U = "auto_fan", he = "vtherm_auto_fan_extended", as = "auto_fan", Qe = "threshold.", cs = "number", ls = "select", ds = "boolean", hs = "text_list", us = `${he}/config/get`, fs = `${he}/config/save`;
function ue(s) {
  return s.startsWith(Qe);
}
function ps(s) {
  return ue(s) ? s.slice(Qe.length) : s;
}
const fe = "group.thresholds", et = "group.general";
function gs(s) {
  return ue(s) ? fe : et;
}
const ms = {
  [fe]: "config.group.thresholds",
  [et]: "config.group.general"
};
async function _s(s, e) {
  return s.callWS({
    type: us,
    thermostat: e
  });
}
async function $s(s, e, t) {
  return s.callWS({
    type: fs,
    thermostat: e,
    values: t
  });
}
function Le(s) {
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
function ys(s) {
  switch (s.kind) {
    case cs:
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
    case ds:
      return { type: "boolean", key: s.key };
    case hs:
      return { type: "text_list", key: s.key };
    case ls:
      return { type: "select", key: s.key, options: vs(s) };
    default:
      return { type: "text", key: s.key };
  }
}
function vs(s) {
  return (s.options ?? []).map((e) => ({ value: e, label: e }));
}
function bs(s) {
  return Ct(ys(s));
}
function ws(s) {
  if (ue(s.key))
    return f("config.threshold.label", { mode: ps(s.key) });
  const e = `config.field.${s.key}`;
  return z(e, "config.title");
}
function As(s, e) {
  return Array.isArray(s) && Array.isArray(e) ? s.length === e.length && s.every((t, n) => t === e[n]) : s === e;
}
function Es(s, e) {
  if (s.kind !== "number")
    return e === void 0 ? null : e;
  if (e === "" || e === void 0 || e === null)
    return null;
  const t = typeof e == "number" ? e : Number(e);
  return Number.isFinite(t) ? Number.isInteger(s.step) ? Math.round(t) : t : null;
}
const F = class F extends k {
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
      return u;
    if (this._loadError !== void 0)
      return this._renderLoadError();
    const t = this._payload;
    return t === void 0 ? p`<p class="empty">${f("config.loading")}</p>` : t.fields.length === 0 ? p`<p class="empty">${f("config.empty")}</p>` : p`
            <h2>${f("config.title")}</h2>
            ${this._renderNotice()} ${this._renderGroups(t)} ${this._renderActions(t)}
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
      n !== void 0 && !As(n, this._values[t]) && (e[t] = n);
    return e;
  }
  get _dirty() {
    return Object.keys(this._changes).length > 0;
  }
  async _load() {
    const e = this.hass;
    if (e !== void 0) {
      try {
        const t = await _s(e, this._target);
        this._apply(t), this._notice = void 0, this._loadError = void 0;
      } catch (t) {
        this._loadError = z(
          `error.${Le(t) ?? ""}`,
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
        const n = await $s(e, this._target, t);
        this._afterSave(n);
      } catch (n) {
        this._notice = {
          kind: "error",
          text: z(`error.${Le(n) ?? ""}`, "error.unknown")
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
      this._apply(e), this._notice = { kind: "success", text: f("config.notice.saved") };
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
            <p class="notice error">${this._loadError}</p>
            <div class="card-actions">
                <button
                    class="primary"
                    @click=${() => {
      this._reload();
    }}
                >
                    ${f("config.action.retry")}
                </button>
            </div>
        `;
  }
  async _reload() {
    this._loadError = void 0, await this._load();
  }
  _renderNotice() {
    const e = this._notice;
    return e === void 0 ? u : p`<p class="notice ${e.kind}">${e.text}</p>`;
  }
  /** Draw the fields group by group, in the order the integration served them. */
  _renderGroups(e) {
    const t = /* @__PURE__ */ new Map();
    for (const i of e.fields) {
      const r = gs(i.key), o = t.get(r);
      o === void 0 ? t.set(r, [i]) : o.push(i);
    }
    const n = [fe, ...t.keys()].filter(
      (i, r, o) => t.has(i) && o.indexOf(i) === r
    );
    return p`${n.map((i) => this._renderGroup(i, t.get(i) ?? []))}`;
  }
  _renderGroup(e, t) {
    const n = ms[e];
    return p`
            ${n === void 0 ? u : p`<h3>${f(n)}</h3>`}
            <div class="fields">${t.map((i) => this._renderField(i))}</div>
        `;
  }
  _renderField(e) {
    const t = this._errors[e.key], n = this._draft[e.key];
    return p`
            <div class="field ${e.kind === "text_list" ? "wide" : ""}">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${bs(e)}
                    .value=${n}
                    .label=${ws(e)}
                    .disabled=${this._busy}
                    @value-changed=${(i) => this._onFieldChanged(e, i.detail.value)}
                ></ha-selector>
                ${t === void 0 ? u : p`<span class="error">${z(`error.${t}`, "error.unknown")}</span>`}
            </div>
        `;
  }
  _onFieldChanged(e, t) {
    if (this._draft = { ...this._draft, [e.key]: Es(e, t) }, this._errors[e.key] !== void 0) {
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
                ${this._dirty ? p`<span class="unsaved">${f("config.notice.unsaved")}</span>` : u}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy}
                    @click=${() => this._discard()}
                >
                    ${f("config.action.discard")}
                </button>
                <button
                    class="primary save"
                    ?disabled=${!t}
                    @click=${() => {
      this._save();
    }}
                >
                    ${this._busy ? f("config.action.saving") : f("config.action.save")}
                </button>
            </div>
        `;
  }
};
F.properties = {
  ...k.properties,
  thermostatId: { attribute: !1, type: String }
}, F.styles = Be`
        :host {
            display: block;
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
        }
        .field.wide {
            grid-column: 1 / -1;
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
let ie = F;
function Z(s, e) {
  try {
    return Tt(s, e);
  } catch {
    return { deviceId: void 0, entities: [], climate: void 0, byKey: {} };
  }
}
function xs(s, e) {
  return Z(s, e).climate;
}
function Ss(s, e) {
  return e === "" ? !1 : Z(s, e).entities.some(
    (t) => t.platform === he
  );
}
function De(s) {
  const e = s?.[as];
  if (!(typeof e != "object" || e === null || Array.isArray(e)))
    return e;
}
function tt(s, e) {
  const { entities: t, climate: n } = Z(s, e);
  if (n !== void 0) {
    const i = De(s.states[n]?.attributes);
    if (i !== void 0)
      return i;
  }
  for (const i of t) {
    if (i.entityId === n)
      continue;
    const r = De(s.states[i.entityId]?.attributes);
    if (r !== void 0)
      return r;
  }
}
function st(s) {
  if (typeof s == "number" && Number.isFinite(s))
    return s;
  if (typeof s == "string" && s.trim() !== "") {
    const e = Number(s);
    return Number.isFinite(e) ? e : void 0;
  }
}
function te(s) {
  return typeof s == "string" && s !== "" ? s : void 0;
}
function Os(s) {
  return typeof s == "boolean" ? s : void 0;
}
function Ts(s) {
  const e = s?.thresholds;
  if (typeof e != "object" || e === null)
    return {};
  const t = {};
  for (const [n, i] of Object.entries(e))
    t[n] = st(i);
  return t;
}
function ks(s, e) {
  const t = tt(s, e);
  if (t !== void 0)
    return {
      enabled: Os(t.enabled),
      currentGap: st(t.current_gap),
      selectedFanMode: te(t.selected_fan_mode),
      sentFanMode: te(t.sent_fan_mode),
      restMode: te(t.rest_mode),
      thresholds: Ts(t)
    };
}
function ze(s, e) {
  return e === "" ? !1 : tt(s, e) !== void 0 ? !0 : Ss(s, e);
}
function Ge(s, e) {
  const t = Z(s, e).deviceId, n = t === void 0 ? void 0 : s.devices?.[t]?.name;
  if (typeof n == "string" && n !== "")
    return n;
  const i = xs(s, e), r = i === void 0 ? void 0 : s.states[i]?.attributes.friendly_name;
  return typeof r == "string" && r !== "" ? r : e;
}
const P = "—", B = class B extends k {
  constructor() {
    super(), this.thermostatId = "";
  }
  render() {
    const e = this.hass;
    if (e === void 0 || this.thermostatId === "")
      return u;
    const t = ks(e, this.thermostatId);
    return t === void 0 ? this._renderUnavailable(e) : p`
            <h2>${f("widget.title")}</h2>
            <p class="subtitle">${Ge(e, this.thermostatId)}</p>
            ${this._renderBody(t)}
        `;
  }
  _renderUnavailable(e) {
    return p`
            <h2>${f("widget.title")}</h2>
            <p class="subtitle">${Ge(e, this.thermostatId)}</p>
            <p class="empty">${f("widget.waiting")}</p>
        `;
  }
  _renderBody(e) {
    const t = this._renderThresholds(e);
    return e.enabled === !1 ? p`<p class="notice">${f("widget.disabled")}</p>${t}` : p`${this._renderDecision(e)}${t}`;
  }
  _renderDecision(e) {
    return p`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${f("widget.gap")}</th>
                        <td class="value ${this._classOf(e.currentGap)}">
                            ${this._renderGap(e.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${f("widget.selected")}</th>
                        <td class="value ${e.selectedFanMode === void 0 ? "missing" : ""}">
                            ${e.selectedFanMode ?? P}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${f("widget.sent")}</th>
                        <td class="value ${e.sentFanMode === void 0 ? "missing" : ""}">
                            ${e.sentFanMode ?? P}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${f("widget.rest")}</th>
                        <td class="value ${e.restMode === void 0 ? "missing" : ""}">
                            ${e.restMode ?? P}
                        </td>
                    </tr>
                </tbody>
            </table>
        `;
  }
  /**
   * Draw the thresholds, in the order Python published them.
   *
   * A key this bundle does not know is drawn as it is rather than dropped: a
   * newer integration may publish a `fan_mode` that did not exist at build
   * time, and hiding it would make the dashboard disagree with the runtime.
   */
  _renderThresholds(e) {
    const t = Object.entries(e.thresholds);
    return t.length === 0 ? p`` : p`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${f("widget.thresholds")}</th>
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
    return t === void 0 ? p`
                <tr>
                    <th scope="row">${e}</th>
                    <td class="value missing">${P}</td>
                </tr>
            ` : t === 0 ? p`
                <tr>
                    <th scope="row">${e}</th>
                    <td class="value inactive">${f("widget.inactive")}</td>
                </tr>
            ` : p`
            <tr>
                <th scope="row">${e}</th>
                <td class="value">${t}</td>
            </tr>
        `;
  }
  _renderGap(e) {
    if (e === void 0)
      return P;
    const t = this.hass?.config?.unit_system?.temperature, n = e.toFixed(1);
    return t === void 0 ? n : `${n} ${t}`;
  }
  _classOf(e) {
    return e === void 0 ? "missing" : "";
  }
};
B.properties = {
  ...k.properties,
  thermostatId: { attribute: !1, type: String }
}, B.styles = Be`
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
let re = B;
const nt = `${U}-widget`, it = `${U}-config-card`;
function rt(s, e) {
  customElements.get(s) === void 0 && customElements.define(s, e);
}
rt(nt, re);
rt(it, ie);
It();
bt({
  id: U,
  translations: q,
  contributions: {
    thermostat_widget: [
      {
        id: `${U}.widget.overview`,
        component: nt,
        size: { columns: 1 },
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => ze(s, e)
      }
    ],
    thermostat_config: [
      {
        id: `${U}.config.auto_fan`,
        component: it,
        title: "contribution.card.title",
        icon: "mdi:fan-auto",
        group: St.features,
        // The card owns its cycle: the dashboard cannot write our fields,
        // so it must draw no save bar of its own.
        save_actions: "component",
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => ze(s, e)
      }
    ]
  }
});
