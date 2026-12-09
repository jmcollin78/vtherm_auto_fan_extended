const _t = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], oe = [1, 2, 3, "full"], ae = [1, 2, 3];
class ce extends Error {
  /** The problems of the definition. */
  issues;
  /**
   * @param issues - The problems of the definition.
   */
  constructor(t) {
    super(`The plugin definition is not valid:
${t.map((e) => `  ${e.path}: ${e.message}`).join(`
`)}`), this.name = "UiPluginValidationError", this.issues = t;
  }
}
const de = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], le = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], J = ["first", "last", "before", "after", "replace", "remove"], he = ["order", "priority", "position", "weight"];
function b(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function w(s) {
  return typeof s == "string" && s.trim() !== "";
}
function _(s) {
  return typeof s == "string" ? JSON.stringify(s) : String(s);
}
function ue(s, t, e) {
  if (!b(s))
    return e.push({ path: t, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const n = Object.keys(s), i = n.filter((a) => !J.includes(a));
  for (const a of i)
    e.push({ path: `${t}.${a}`, message: `Unknown placement form '${a}', expected one of ${J.join(", ")}. A numeric order is not supported` });
  const r = n.filter((a) => J.includes(a));
  if (r.length !== 1)
    return e.push({ path: t, message: `A placement has exactly one form, found ${r.length === 0 ? "none" : r.join(" and ")}` }), !1;
  const o = r[0], l = s[o];
  return (o === "first" || o === "last") && l !== !0 ? (e.push({ path: `${t}.${o}`, message: `The value of '${o}' must be true, got ${_(l)}` }), !1) : o !== "first" && o !== "last" && !w(l) ? (e.push({ path: `${t}.${o}`, message: `The value of '${o}' must be the identifier of a contribution, got ${_(l)}` }), !1) : i.length === 0;
}
function $t(s, t, e, n) {
  t in s && !w(s[t]) && n.push({ path: `${e}.${t}`, message: `'${t}' must be a non-empty string, got ${_(s[t])}` });
}
function X(s, t, e, n, i) {
  w(s[t]) || n.push({ path: `${e}.${t}`, message: `'${t}' is required: ${i}` });
}
const G = ["general_config", "thermostat_config"];
function fe(s, t, e, n) {
  G.includes(s) ? t !== "component" && t !== "dashboard" && n.push({ path: e, message: `'save_actions' must be "component" or "dashboard", got ${_(t)}` }) : n.push({ path: e, message: `'save_actions' is only accepted by the contributions of ${G.join(" and ")}` });
}
function yt(s, t, e, n, i) {
  G.includes(s) ? i !== void 0 && n.push({ path: `${e}.${t}`, message: i }) : n.push({ path: `${e}.${t}`, message: `'${t}' is only accepted by the contributions of ${G.join(" and ")}` });
}
const vt = ["global_widget", "thermostat_widget"], bt = ["columns", "rows"];
function pe(s, t, e, n) {
  if (!vt.includes(s)) {
    n.push({ path: e, message: `'size' is only accepted by the contributions of ${vt.join(" and ")}` });
    return;
  }
  if (!b(t)) {
    n.push({ path: e, message: `'size' must be an object with 'columns' and 'rows', got ${_(t)}` });
    return;
  }
  for (const i of Object.keys(t).filter((r) => !bt.includes(r)))
    n.push({ path: `${e}.${i}`, message: `Unknown key '${i}' of 'size', expected ${bt.join(" or ")}` });
  "columns" in t && !oe.includes(t.columns) && n.push({ path: `${e}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${_(t.columns)}` }), "rows" in t && !ae.includes(t.rows) && n.push({ path: `${e}.rows`, message: `'rows' must be 1, 2 or 3, got ${_(t.rows)}` });
}
function ge(s, t, e, n, i) {
  if (!b(e)) {
    i.push({ path: n, message: "A contribution must be an object" });
    return;
  }
  const r = `${s}.`, o = e.id;
  w(o) ? (!o.startsWith(r) || o.length === r.length) && i.push({ path: `${n}.id`, message: `The identifier ${_(o)} must start with the identifier of the plugin and a dot, followed by a name (${r}<name>)` }) : i.push({ path: `${n}.id`, message: "'id' is required and must be a non-empty string" });
  for (const a of he)
    a in e && i.push({ path: `${n}.${a}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let l = !1;
  return "placement" in e && (ue(e.placement, `${n}.placement`, i), l = b(e.placement) && "remove" in e.placement), "on_missing" in e && e.on_missing !== "last" && e.on_missing !== "skip" && i.push({ path: `${n}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${_(e.on_missing)}` }), "visible" in e && typeof e.visible != "function" && i.push({ path: `${n}.visible`, message: "'visible' must be a function" }), l || (de.includes(t) && X(e, "title", n, i, "the key of the title in the translation catalog of the plugin"), le.includes(t) && X(e, "component", n, i, "the tag name of the custom element"), t === "tab_page" && X(e, "tab", n, i, "the identifier of the top tab where the entry is shown"), t === "top_tab" && "zone" in e && e.zone !== "start" && e.zone !== "end" && i.push({ path: `${n}.zone`, message: `'zone' must be "start" or "end", got ${_(e.zone)}` }), "save_actions" in e && fe(t, e.save_actions, `${n}.save_actions`, i), "status" in e && yt(t, "status", n, i, typeof e.status == "function" ? void 0 : "'status' must be a function"), "feature" in e && yt(t, "feature", n, i, w(e.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in e && pe(t, e.size, `${n}.size`, i), $t(e, "icon", n, i), $t(e, "group", n, i)), w(o) ? o : void 0;
}
function me(s) {
  const t = [];
  if (!b(s))
    return [{ path: "definition", message: "The definition must be an object with an 'id' and 'contributions'" }];
  const e = s.id;
  w(e) || t.push({ path: "id", message: "'id' is required and must be a non-empty string" });
  const n = s.translations;
  (!b(n) || !b(n.english)) && t.push({ path: "translations", message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog" });
  const i = s.contributions;
  if (!b(i))
    return t.push({ path: "contributions", message: "'contributions' is required and must be an object with the contributions by hook" }), t;
  for (const [r, o] of Object.entries(i)) {
    if (!_t.includes(r)) {
      t.push({ path: `contributions.${r}`, message: `Unknown hook '${r}', expected one of ${_t.join(", ")}` });
      continue;
    }
    if (!Array.isArray(o)) {
      t.push({ path: `contributions.${r}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const l = /* @__PURE__ */ new Map();
    o.forEach((a, d) => {
      const c = `contributions.${r}[${d}]`, h = ge(w(e) ? e : "", r, a, c, t);
      if (h !== void 0) {
        const g = l.get(h);
        g !== void 0 ? t.push({ path: `${c}.id`, message: `The identifier ${_(h)} is already used by contributions.${r}[${g}]` }) : l.set(h, d);
      }
    });
  }
  return t;
}
function _e(s) {
  const t = me(s);
  if (t.length > 0)
    throw new ce(t);
}
class $e extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const ye = "VThermUiPluginRegistry";
function ve() {
  const s = globalThis[ye];
  if (s === void 0)
    throw new $e();
  return s;
}
function be(s) {
  _e(s), ve().register(s);
}
function st(s) {
  return s.trim().toLowerCase().replace(/_/g, "-");
}
function wt(s) {
  const t = st(s), e = t.split("-")[0] ?? t;
  return [...new Set([t, e, "en"].filter((n) => n !== ""))];
}
function we(s) {
  return typeof s == "function";
}
function Ae(s) {
  const t = Object.keys(s), e = s.default, n = Object.prototype.toString.call(s) === "[object Module]" && "default" in s, i = t.length === 1 && t[0] === "default" && typeof e == "object" && e !== null && typeof e.other != "string";
  return n || i ? e : s;
}
function Ee(s, t, e) {
  const n = new Intl.PluralRules(t).select(e);
  return s[n] ?? s.other;
}
function Se(s, t = {}) {
  const e = /* @__PURE__ */ new Map([["en", s]]), n = /* @__PURE__ */ new Map();
  for (const [d, c] of Object.entries(t))
    we(c) ? n.set(st(d), c) : e.set(st(d), c);
  const i = [], r = /* @__PURE__ */ new Set();
  let o = "en";
  const l = (d) => {
    const c = `${d.code}|${d.language}|${d.key}|${d.detail ?? ""}`;
    r.has(c) || (r.add(c), i.push(d));
  }, a = (d, c, h = {}) => {
    const g = wt(d);
    for (const m of g) {
      const $ = e.get(m)?.[c];
      if ($ === void 0)
        continue;
      m === "en" && g.some((y) => y !== "en" && e.has(y)) && l({ code: "fallback", language: d, key: c });
      let Z;
      if (typeof $ == "string")
        Z = $;
      else {
        const y = h.count;
        typeof y != "number" && l({ code: "missing_param", language: d, key: c, detail: "count" }), Z = Ee($, m, typeof y == "number" ? y : Number.NaN);
      }
      return Z.replace(/\{(\w+)\}/g, (y, gt) => {
        const mt = h[gt];
        return mt === void 0 ? (l({ code: "missing_param", language: d, key: c, detail: gt }), y) : String(mt);
      });
    }
    return l({ code: "missing_key", language: d, key: c }), c;
  };
  return {
    english: s,
    catalogs: t,
    t: (d, c) => a(o, d, c),
    get language() {
      return o;
    },
    async setLanguage(d) {
      o = d, await Promise.all(wt(d).filter((c) => n.has(c) && !e.has(c)).map(async (c) => {
        try {
          const h = await n.get(c)();
          e.set(c, Ae(h));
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
const xe = {
  features: "core:features"
}, Oe = "versatile_thermostat", At = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function Te(s, t) {
  const e = s.devices, n = s.entities;
  if (e === void 0 || n === void 0 || typeof t != "string" || t === "")
    return At;
  const i = Object.values(e).find((a) => (a.identifiers ?? []).some((d) => d[0] === Oe && d[1] === t));
  if (i === void 0)
    return At;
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
const ke = ["sensor", "binary_sensor"];
function Et(s) {
  const t = s.domains ?? [], e = s.device_classes ?? [];
  if (e.length === 0)
    return t.length === 0 ? void 0 : [{ domain: [...t] }];
  const n = s.device_class_domains ?? ke, i = t.length === 0 ? [...n] : t.filter((o) => n.includes(o)), r = t.filter((o) => !n.includes(o));
  return [
    ...i.length === 0 ? [] : [{ domain: i, device_class: [...e] }],
    ...r.length === 0 ? [] : [{ domain: r }]
  ];
}
function C(s, t) {
  return t === void 0 ? {} : { [s]: t };
}
function Ce(s) {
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
      return { entity: { ...C("filter", Et(s)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: s.reorder ?? !0, ...C("filter", Et(s)) } };
    case "select":
      return { select: { options: s.options.map((t) => ({ value: t.value, label: t.label })), mode: s.mode ?? "dropdown" } };
    case "duration":
      return { duration: {} };
    case "time":
      return { time: {} };
    case "template":
      return { template: {} };
  }
}
const Ft = [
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
], Ne = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), Vt = () => Ft.filter((s) => !Ne.has(s)), St = ["ha-spinner", "ha-circular-progress"], Pe = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let xt;
function Q(s = customElements) {
  const t = [...Ft, ...St], e = Object.fromEntries(t.map((n) => [n, s.get(n) !== void 0]));
  return { loaded: e["ha-selector"], defined: e, spinner: St.find((n) => e[n]) };
}
const Me = (s) => Vt().every((t) => s.defined[t]) && s.spinner !== void 0, Ot = (s) => new Promise((t) => setTimeout(t, s));
async function Re(s) {
  try {
    const t = document.createElement("partial-panel-resolver");
    if (typeof t.getRoutes != "function")
      return;
    await t.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await s.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function Ue(s, t) {
  const e = Q(s);
  if (Me(e) || !Pe.some((r) => s.get(r) !== void 0))
    return e;
  const n = Vt().filter((r) => !e.defined[r]), i = Promise.all(n.map((r) => s.whenDefined(r)));
  return await Promise.race([i, Ot(t)]), Q(s).loaded || (await Re(s), await Promise.race([s.whenDefined("ha-selector"), Ot(t / 2)])), Q(s);
}
function Ie(s = {}) {
  return xt ??= Ue(s.registry ?? customElements, s.timeout ?? 1e4), xt;
}
const L = globalThis, ot = L.ShadowRoot && (L.ShadyCSS === void 0 || L.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, at = /* @__PURE__ */ Symbol(), Tt = /* @__PURE__ */ new WeakMap();
let qt = class {
  constructor(t, e, n) {
    if (this._$cssResult$ = !0, n !== at) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t, this.t = e;
  }
  get styleSheet() {
    let t = this.o;
    const e = this.t;
    if (ot && t === void 0) {
      const n = e !== void 0 && e.length === 1;
      n && (t = Tt.get(e)), t === void 0 && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), n && Tt.set(e, t));
    }
    return t;
  }
  toString() {
    return this.cssText;
  }
};
const je = (s) => new qt(typeof s == "string" ? s : s + "", void 0, at), Bt = (s, ...t) => {
  const e = s.length === 1 ? s[0] : t.reduce((n, i, r) => n + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + s[r + 1], s[0]);
  return new qt(e, s, at);
}, He = (s, t) => {
  if (ot) s.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
  else for (const e of t) {
    const n = document.createElement("style"), i = L.litNonce;
    i !== void 0 && n.setAttribute("nonce", i), n.textContent = e.cssText, s.appendChild(n);
  }
}, kt = ot ? (s) => s : (s) => s instanceof CSSStyleSheet ? ((t) => {
  let e = "";
  for (const n of t.cssRules) e += n.cssText;
  return je(e);
})(s) : s;
const { is: De, defineProperty: Le, getOwnPropertyDescriptor: ze, getOwnPropertyNames: Ge, getOwnPropertySymbols: Fe, getPrototypeOf: Ve } = Object, K = globalThis, Ct = K.trustedTypes, qe = Ct ? Ct.emptyScript : "", Be = K.reactiveElementPolyfillSupport, M = (s, t) => s, nt = { toAttribute(s, t) {
  switch (t) {
    case Boolean:
      s = s ? qe : null;
      break;
    case Object:
    case Array:
      s = s == null ? s : JSON.stringify(s);
  }
  return s;
}, fromAttribute(s, t) {
  let e = s;
  switch (t) {
    case Boolean:
      e = s !== null;
      break;
    case Number:
      e = s === null ? null : Number(s);
      break;
    case Object:
    case Array:
      try {
        e = JSON.parse(s);
      } catch {
        e = null;
      }
  }
  return e;
} }, Kt = (s, t) => !De(s, t), Nt = { attribute: !0, type: String, converter: nt, reflect: !1, useDefault: !1, hasChanged: Kt };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), K.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let x = class extends HTMLElement {
  static addInitializer(t) {
    this._$Ei(), (this.l ??= []).push(t);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t, e = Nt) {
    if (e.state && (e.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((e = Object.create(e)).wrapped = !0), this.elementProperties.set(t, e), !e.noAccessor) {
      const n = /* @__PURE__ */ Symbol(), i = this.getPropertyDescriptor(t, n, e);
      i !== void 0 && Le(this.prototype, t, i);
    }
  }
  static getPropertyDescriptor(t, e, n) {
    const { get: i, set: r } = ze(this.prototype, t) ?? { get() {
      return this[e];
    }, set(o) {
      this[e] = o;
    } };
    return { get: i, set(o) {
      const l = i?.call(this);
      r?.call(this, o), this.requestUpdate(t, l, n);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(t) {
    return this.elementProperties.get(t) ?? Nt;
  }
  static _$Ei() {
    if (this.hasOwnProperty(M("elementProperties"))) return;
    const t = Ve(this);
    t.finalize(), t.l !== void 0 && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(M("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(M("properties"))) {
      const e = this.properties, n = [...Ge(e), ...Fe(e)];
      for (const i of n) this.createProperty(i, e[i]);
    }
    const t = this[Symbol.metadata];
    if (t !== null) {
      const e = litPropertyMetadata.get(t);
      if (e !== void 0) for (const [n, i] of e) this.elementProperties.set(n, i);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [e, n] of this.elementProperties) {
      const i = this._$Eu(e, n);
      i !== void 0 && this._$Eh.set(i, e);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(t) {
    const e = [];
    if (Array.isArray(t)) {
      const n = new Set(t.flat(1 / 0).reverse());
      for (const i of n) e.unshift(kt(i));
    } else t !== void 0 && e.push(kt(t));
    return e;
  }
  static _$Eu(t, e) {
    const n = e.attribute;
    return n === !1 ? void 0 : typeof n == "string" ? n : typeof t == "string" ? t.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((t) => this.enableUpdating = t), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t) => t(this));
  }
  addController(t) {
    (this._$EO ??= /* @__PURE__ */ new Set()).add(t), this.renderRoot !== void 0 && this.isConnected && t.hostConnected?.();
  }
  removeController(t) {
    this._$EO?.delete(t);
  }
  _$E_() {
    const t = /* @__PURE__ */ new Map(), e = this.constructor.elementProperties;
    for (const n of e.keys()) this.hasOwnProperty(n) && (t.set(n, this[n]), delete this[n]);
    t.size > 0 && (this._$Ep = t);
  }
  createRenderRoot() {
    const t = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return He(t, this.constructor.elementStyles), t;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((t) => t.hostConnected?.());
  }
  enableUpdating(t) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((t) => t.hostDisconnected?.());
  }
  attributeChangedCallback(t, e, n) {
    this._$AK(t, n);
  }
  _$ET(t, e) {
    const n = this.constructor.elementProperties.get(t), i = this.constructor._$Eu(t, n);
    if (i !== void 0 && n.reflect === !0) {
      const r = (n.converter?.toAttribute !== void 0 ? n.converter : nt).toAttribute(e, n.type);
      this._$Em = t, r == null ? this.removeAttribute(i) : this.setAttribute(i, r), this._$Em = null;
    }
  }
  _$AK(t, e) {
    const n = this.constructor, i = n._$Eh.get(t);
    if (i !== void 0 && this._$Em !== i) {
      const r = n.getPropertyOptions(i), o = typeof r.converter == "function" ? { fromAttribute: r.converter } : r.converter?.fromAttribute !== void 0 ? r.converter : nt;
      this._$Em = i;
      const l = o.fromAttribute(e, r.type);
      this[i] = l ?? this._$Ej?.get(i) ?? l, this._$Em = null;
    }
  }
  requestUpdate(t, e, n, i = !1, r) {
    if (t !== void 0) {
      const o = this.constructor;
      if (i === !1 && (r = this[t]), n ??= o.getPropertyOptions(t), !((n.hasChanged ?? Kt)(r, e) || n.useDefault && n.reflect && r === this._$Ej?.get(t) && !this.hasAttribute(o._$Eu(t, n)))) return;
      this.C(t, e, n);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(t, e, { useDefault: n, reflect: i, wrapped: r }, o) {
    n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(t) && (this._$Ej.set(t, o ?? e ?? this[t]), r !== !0 || o !== void 0) || (this._$AL.has(t) || (this.hasUpdated || n || (e = void 0), this._$AL.set(t, e)), i === !0 && this._$Em !== t && (this._$Eq ??= /* @__PURE__ */ new Set()).add(t));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (e) {
      Promise.reject(e);
    }
    const t = this.scheduleUpdate();
    return t != null && await t, !this.isUpdatePending;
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
    let t = !1;
    const e = this._$AL;
    try {
      t = this.shouldUpdate(e), t ? (this.willUpdate(e), this._$EO?.forEach((n) => n.hostUpdate?.()), this.update(e)) : this._$EM();
    } catch (n) {
      throw t = !1, this._$EM(), n;
    }
    t && this._$AE(e);
  }
  willUpdate(t) {
  }
  _$AE(t) {
    this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(t)), this.updated(t);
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
  shouldUpdate(t) {
    return !0;
  }
  update(t) {
    this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
  }
  updated(t) {
  }
  firstUpdated(t) {
  }
};
x.elementStyles = [], x.shadowRootOptions = { mode: "open" }, x[M("elementProperties")] = /* @__PURE__ */ new Map(), x[M("finalized")] = /* @__PURE__ */ new Map(), Be?.({ ReactiveElement: x }), (K.reactiveElementVersions ??= []).push("2.1.2");
const ct = globalThis, Pt = (s) => s, F = ct.trustedTypes, Mt = F ? F.createPolicy("lit-html", { createHTML: (s) => s }) : void 0, Wt = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, Yt = "?" + v, Ke = `<${Yt}>`, S = document, I = () => S.createComment(""), j = (s) => s === null || typeof s != "object" && typeof s != "function", dt = Array.isArray, We = (s) => dt(s) || typeof s?.[Symbol.iterator] == "function", tt = `[ 	
\f\r]`, N = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Rt = /-->/g, Ut = />/g, A = RegExp(`>|${tt}(?:([^\\s"'>=/]+)(${tt}*=${tt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), It = /'/g, jt = /"/g, Zt = /^(?:script|style|textarea|title)$/i, Ye = (s) => (t, ...e) => ({ _$litType$: s, strings: t, values: e }), p = Ye(1), O = /* @__PURE__ */ Symbol.for("lit-noChange"), u = /* @__PURE__ */ Symbol.for("lit-nothing"), Ht = /* @__PURE__ */ new WeakMap(), E = S.createTreeWalker(S, 129);
function Jt(s, t) {
  if (!dt(s) || !s.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Mt !== void 0 ? Mt.createHTML(t) : t;
}
const Ze = (s, t) => {
  const e = s.length - 1, n = [];
  let i, r = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = N;
  for (let l = 0; l < e; l++) {
    const a = s[l];
    let d, c, h = -1, g = 0;
    for (; g < a.length && (o.lastIndex = g, c = o.exec(a), c !== null); ) g = o.lastIndex, o === N ? c[1] === "!--" ? o = Rt : c[1] !== void 0 ? o = Ut : c[2] !== void 0 ? (Zt.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : c[3] !== void 0 && (o = A) : o === A ? c[0] === ">" ? (o = i ?? N, h = -1) : c[1] === void 0 ? h = -2 : (h = o.lastIndex - c[2].length, d = c[1], o = c[3] === void 0 ? A : c[3] === '"' ? jt : It) : o === jt || o === It ? o = A : o === Rt || o === Ut ? o = N : (o = A, i = void 0);
    const m = o === A && s[l + 1].startsWith("/>") ? " " : "";
    r += o === N ? a + Ke : h >= 0 ? (n.push(d), a.slice(0, h) + Wt + a.slice(h) + v + m) : a + v + (h === -2 ? l : m);
  }
  return [Jt(s, r + (s[e] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), n];
};
class H {
  constructor({ strings: t, _$litType$: e }, n) {
    let i;
    this.parts = [];
    let r = 0, o = 0;
    const l = t.length - 1, a = this.parts, [d, c] = Ze(t, e);
    if (this.el = H.createElement(d, n), E.currentNode = this.el.content, e === 2 || e === 3) {
      const h = this.el.content.firstChild;
      h.replaceWith(...h.childNodes);
    }
    for (; (i = E.nextNode()) !== null && a.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const h of i.getAttributeNames()) if (h.endsWith(Wt)) {
          const g = c[o++], m = i.getAttribute(h).split(v), $ = /([.?@])?(.*)/.exec(g);
          a.push({ type: 1, index: r, name: $[2], strings: m, ctor: $[1] === "." ? Xe : $[1] === "?" ? Qe : $[1] === "@" ? ts : W }), i.removeAttribute(h);
        } else h.startsWith(v) && (a.push({ type: 6, index: r }), i.removeAttribute(h));
        if (Zt.test(i.tagName)) {
          const h = i.textContent.split(v), g = h.length - 1;
          if (g > 0) {
            i.textContent = F ? F.emptyScript : "";
            for (let m = 0; m < g; m++) i.append(h[m], I()), E.nextNode(), a.push({ type: 2, index: ++r });
            i.append(h[g], I());
          }
        }
      } else if (i.nodeType === 8) if (i.data === Yt) a.push({ type: 2, index: r });
      else {
        let h = -1;
        for (; (h = i.data.indexOf(v, h + 1)) !== -1; ) a.push({ type: 7, index: r }), h += v.length - 1;
      }
      r++;
    }
  }
  static createElement(t, e) {
    const n = S.createElement("template");
    return n.innerHTML = t, n;
  }
}
function T(s, t, e = s, n) {
  if (t === O) return t;
  let i = n !== void 0 ? e._$Co?.[n] : e._$Cl;
  const r = j(t) ? void 0 : t._$litDirective$;
  return i?.constructor !== r && (i?._$AO?.(!1), r === void 0 ? i = void 0 : (i = new r(s), i._$AT(s, e, n)), n !== void 0 ? (e._$Co ??= [])[n] = i : e._$Cl = i), i !== void 0 && (t = T(s, i._$AS(s, t.values), i, n)), t;
}
class Je {
  constructor(t, e) {
    this._$AV = [], this._$AN = void 0, this._$AD = t, this._$AM = e;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(t) {
    const { el: { content: e }, parts: n } = this._$AD, i = (t?.creationScope ?? S).importNode(e, !0);
    E.currentNode = i;
    let r = E.nextNode(), o = 0, l = 0, a = n[0];
    for (; a !== void 0; ) {
      if (o === a.index) {
        let d;
        a.type === 2 ? d = new D(r, r.nextSibling, this, t) : a.type === 1 ? d = new a.ctor(r, a.name, a.strings, this, t) : a.type === 6 && (d = new es(r, this, t)), this._$AV.push(d), a = n[++l];
      }
      o !== a?.index && (r = E.nextNode(), o++);
    }
    return E.currentNode = S, i;
  }
  p(t) {
    let e = 0;
    for (const n of this._$AV) n !== void 0 && (n.strings !== void 0 ? (n._$AI(t, n, e), e += n.strings.length - 2) : n._$AI(t[e])), e++;
  }
}
class D {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(t, e, n, i) {
    this.type = 2, this._$AH = u, this._$AN = void 0, this._$AA = t, this._$AB = e, this._$AM = n, this.options = i, this._$Cv = i?.isConnected ?? !0;
  }
  get parentNode() {
    let t = this._$AA.parentNode;
    const e = this._$AM;
    return e !== void 0 && t?.nodeType === 11 && (t = e.parentNode), t;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(t, e = this) {
    t = T(this, t, e), j(t) ? t === u || t == null || t === "" ? (this._$AH !== u && this._$AR(), this._$AH = u) : t !== this._$AH && t !== O && this._(t) : t._$litType$ !== void 0 ? this.$(t) : t.nodeType !== void 0 ? this.T(t) : We(t) ? this.k(t) : this._(t);
  }
  O(t) {
    return this._$AA.parentNode.insertBefore(t, this._$AB);
  }
  T(t) {
    this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
  }
  _(t) {
    this._$AH !== u && j(this._$AH) ? this._$AA.nextSibling.data = t : this.T(S.createTextNode(t)), this._$AH = t;
  }
  $(t) {
    const { values: e, _$litType$: n } = t, i = typeof n == "number" ? this._$AC(t) : (n.el === void 0 && (n.el = H.createElement(Jt(n.h, n.h[0]), this.options)), n);
    if (this._$AH?._$AD === i) this._$AH.p(e);
    else {
      const r = new Je(i, this), o = r.u(this.options);
      r.p(e), this.T(o), this._$AH = r;
    }
  }
  _$AC(t) {
    let e = Ht.get(t.strings);
    return e === void 0 && Ht.set(t.strings, e = new H(t)), e;
  }
  k(t) {
    dt(this._$AH) || (this._$AH = [], this._$AR());
    const e = this._$AH;
    let n, i = 0;
    for (const r of t) i === e.length ? e.push(n = new D(this.O(I()), this.O(I()), this, this.options)) : n = e[i], n._$AI(r), i++;
    i < e.length && (this._$AR(n && n._$AB.nextSibling, i), e.length = i);
  }
  _$AR(t = this._$AA.nextSibling, e) {
    for (this._$AP?.(!1, !0, e); t !== this._$AB; ) {
      const n = Pt(t).nextSibling;
      Pt(t).remove(), t = n;
    }
  }
  setConnected(t) {
    this._$AM === void 0 && (this._$Cv = t, this._$AP?.(t));
  }
}
class W {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t, e, n, i, r) {
    this.type = 1, this._$AH = u, this._$AN = void 0, this.element = t, this.name = e, this._$AM = i, this.options = r, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(new String()), this.strings = n) : this._$AH = u;
  }
  _$AI(t, e = this, n, i) {
    const r = this.strings;
    let o = !1;
    if (r === void 0) t = T(this, t, e, 0), o = !j(t) || t !== this._$AH && t !== O, o && (this._$AH = t);
    else {
      const l = t;
      let a, d;
      for (t = r[0], a = 0; a < r.length - 1; a++) d = T(this, l[n + a], e, a), d === O && (d = this._$AH[a]), o ||= !j(d) || d !== this._$AH[a], d === u ? t = u : t !== u && (t += (d ?? "") + r[a + 1]), this._$AH[a] = d;
    }
    o && !i && this.j(t);
  }
  j(t) {
    t === u ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
  }
}
class Xe extends W {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t) {
    this.element[this.name] = t === u ? void 0 : t;
  }
}
class Qe extends W {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t) {
    this.element.toggleAttribute(this.name, !!t && t !== u);
  }
}
class ts extends W {
  constructor(t, e, n, i, r) {
    super(t, e, n, i, r), this.type = 5;
  }
  _$AI(t, e = this) {
    if ((t = T(this, t, e, 0) ?? u) === O) return;
    const n = this._$AH, i = t === u && n !== u || t.capture !== n.capture || t.once !== n.once || t.passive !== n.passive, r = t !== u && (n === u || i);
    i && this.element.removeEventListener(this.name, this, n), r && this.element.addEventListener(this.name, this, t), this._$AH = t;
  }
  handleEvent(t) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, t) : this._$AH.handleEvent(t);
  }
}
class es {
  constructor(t, e, n) {
    this.element = t, this.type = 6, this._$AN = void 0, this._$AM = e, this.options = n;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t) {
    T(this, t);
  }
}
const ss = ct.litHtmlPolyfillSupport;
ss?.(H, D), (ct.litHtmlVersions ??= []).push("3.3.3");
const ns = (s, t, e) => {
  const n = e?.renderBefore ?? t;
  let i = n._$litPart$;
  if (i === void 0) {
    const r = e?.renderBefore ?? null;
    n._$litPart$ = i = new D(t.insertBefore(I(), r), r, void 0, e ?? {});
  }
  return i._$AI(s), i;
};
const lt = globalThis;
class R extends x {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const t = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= t.firstChild, t;
  }
  update(t) {
    const e = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = ns(e, this.renderRoot, this.renderOptions);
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
R._$litElement$ = !0, R.finalized = !0, lt.litElementHydrateSupport?.({ LitElement: R });
const is = lt.litElementPolyfillSupport;
is?.({ LitElement: R });
(lt.litElementVersions ??= []).push("4.2.2");
const Xt = {
  "contribution.card.title": "Auto fan",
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
}, rs = {
  "contribution.card.title": "Ventilateur auto",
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
}, V = Se(Xt, { fr: rs }), f = V.t;
function os(s) {
  return s in Xt;
}
function z(s, t) {
  return os(s) ? f(s) : f(t);
}
const pt = class pt extends R {
  constructor() {
    super(), this.narrow = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this._syncLanguage();
  }
  updated(t) {
    super.updated(t), t.has("hass") && this._syncLanguage();
  }
  /**
   * Adopt the language of the dashboard.
   *
   * `setLanguage` is asynchronous, so that a catalog declared as a lazy loader
   * is fetched, which is why the redraw waits for it.
   */
  _syncLanguage() {
    const t = this.hass?.language;
    t === void 0 || t === V.language || V.setLanguage(t).then(() => {
      this.requestUpdate();
    });
  }
};
pt.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean }
};
let k = pt;
const U = "auto_fan", ht = "vtherm_auto_fan_extended", as = "auto_fan", Qt = "threshold.", cs = "number", ds = "select", ls = "boolean", hs = "text_list", us = `${ht}/config/get`, fs = `${ht}/config/save`;
function ut(s) {
  return s.startsWith(Qt);
}
function ps(s) {
  return ut(s) ? s.slice(Qt.length) : s;
}
const ft = "group.thresholds", te = "group.general";
function gs(s) {
  return ut(s) ? ft : te;
}
const ms = {
  [ft]: "config.group.thresholds",
  [te]: "config.group.general"
};
async function _s(s, t) {
  return s.callWS({
    type: us,
    thermostat: t
  });
}
async function $s(s, t, e) {
  return s.callWS({
    type: fs,
    thermostat: t,
    values: e
  });
}
function Dt(s) {
  if (typeof s != "object" || s === null)
    return;
  const t = s.code;
  if (typeof t == "string" && t !== "")
    return t;
  const e = s.data;
  if (typeof e == "object" && e !== null) {
    const n = e.code;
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
    case ls:
      return { type: "boolean", key: s.key };
    case hs:
      return { type: "text_list", key: s.key };
    case ds:
      return { type: "select", key: s.key, options: vs(s) };
    default:
      return { type: "text", key: s.key };
  }
}
function vs(s) {
  return (s.options ?? []).map((t) => ({ value: t, label: t }));
}
function bs(s) {
  return Ce(ys(s));
}
function ws(s) {
  if (ut(s.key))
    return f("config.threshold.label", { mode: ps(s.key) });
  const t = `config.field.${s.key}`;
  return z(t, "config.title");
}
function As(s, t) {
  return Array.isArray(s) && Array.isArray(t) ? s.length === t.length && s.every((e, n) => e === t[n]) : s === t;
}
function Es(s, t) {
  if (s.kind !== "number")
    return t === void 0 ? null : t;
  if (t === "" || t === void 0 || t === null)
    return null;
  const e = typeof t == "number" ? t : Number(t);
  return Number.isFinite(e) ? Number.isInteger(s.step) ? Math.round(e) : e : null;
}
const q = class q extends k {
  constructor() {
    super(), this._draft = {}, this._errors = {}, this._busy = !1, this.thermostatId = "";
  }
  connectedCallback() {
    super.connectedCallback(), this._load();
  }
  updated(t) {
    super.updated(t), t.has("thermostatId") && this.thermostatId !== "" ? this._load() : t.has("hass") && this._payload === void 0 && this._loadError === void 0 && this._load();
  }
  render() {
    if (this.hass === void 0)
      return u;
    if (this._loadError !== void 0)
      return this._renderLoadError();
    const e = this._payload;
    return e === void 0 ? p`<p class="empty">${f("config.loading")}</p>` : e.fields.length === 0 ? p`<p class="empty">${f("config.empty")}</p>` : p`
            <h2>${f("config.title")}</h2>
            ${this._renderNotice()} ${this._renderGroups(e)} ${this._renderActions(e)}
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
    const t = {};
    for (const [e, n] of Object.entries(this._draft))
      n !== void 0 && !As(n, this._values[e]) && (t[e] = n);
    return t;
  }
  get _dirty() {
    return Object.keys(this._changes).length > 0;
  }
  async _load() {
    const t = this.hass;
    if (t !== void 0) {
      try {
        const e = await _s(t, this._target);
        this._apply(e), this._notice = void 0, this._loadError = void 0;
      } catch (e) {
        this._loadError = z(
          `error.${Dt(e) ?? ""}`,
          "error.unknown"
        );
      }
      this.requestUpdate();
    }
  }
  /** Replace the loaded values and the draft with an answer of the integration. */
  _apply(t) {
    this._payload = t, this._draft = { ...t.values }, this._errors = {};
  }
  async _save() {
    const t = this.hass;
    if (t === void 0 || this._busy)
      return;
    const e = this._changes;
    if (Object.keys(e).length !== 0) {
      this._busy = !0, this._notice = void 0, this.requestUpdate();
      try {
        const n = await $s(t, this._target, e);
        this._afterSave(n);
      } catch (n) {
        this._notice = {
          kind: "error",
          text: z(`error.${Dt(n) ?? ""}`, "error.unknown")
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
  _afterSave(t) {
    if (t.saved) {
      this._apply(t), this._notice = { kind: "success", text: f("config.notice.saved") };
      return;
    }
    this._payload = t, this._errors = t.errors, this._notice = void 0;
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
    const t = this._notice;
    return t === void 0 ? u : p`<p class="notice ${t.kind}">${t.text}</p>`;
  }
  /** Draw the fields group by group, in the order the integration served them. */
  _renderGroups(t) {
    const e = /* @__PURE__ */ new Map();
    for (const i of t.fields) {
      const r = gs(i.key), o = e.get(r);
      o === void 0 ? e.set(r, [i]) : o.push(i);
    }
    const n = [ft, ...e.keys()].filter(
      (i, r, o) => e.has(i) && o.indexOf(i) === r
    );
    return p`${n.map((i) => this._renderGroup(i, e.get(i) ?? []))}`;
  }
  _renderGroup(t, e) {
    const n = ms[t];
    return p`
            ${n === void 0 ? u : p`<h3>${f(n)}</h3>`}
            <div class="fields">${e.map((i) => this._renderField(i))}</div>
        `;
  }
  _renderField(t) {
    const e = this._errors[t.key], n = this._draft[t.key];
    return p`
            <div class="field ${t.kind === "text_list" ? "wide" : ""}">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${bs(t)}
                    .value=${n}
                    .label=${ws(t)}
                    .disabled=${this._busy}
                    @value-changed=${(i) => this._onFieldChanged(t, i.detail.value)}
                ></ha-selector>
                ${e === void 0 ? u : p`<span class="error">${z(`error.${e}`, "error.unknown")}</span>`}
            </div>
        `;
  }
  _onFieldChanged(t, e) {
    if (this._draft = { ...this._draft, [t.key]: Es(t, e) }, this._errors[t.key] !== void 0) {
      const n = { ...this._errors };
      delete n[t.key], this._errors = n;
    }
    this._notice = void 0, this.requestUpdate();
  }
  /**
   * Draw the action row: aligned to the end, the save action last.
   *
   * The order and the alignment are asserted by a test, because the row is the
   * only place that says whether the draft has been written.
   */
  _renderActions(t) {
    const e = this._dirty && !this._busy && t.thermostat !== null;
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
                    ?disabled=${!e}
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
q.properties = {
  ...k.properties,
  thermostatId: { attribute: !1, type: String }
}, q.styles = Bt`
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
let it = q;
function Y(s, t) {
  try {
    return Te(s, t);
  } catch {
    return { deviceId: void 0, entities: [], climate: void 0, byKey: {} };
  }
}
function Ss(s, t) {
  return Y(s, t).climate;
}
function xs(s, t) {
  return t === "" ? !1 : Y(s, t).entities.some(
    (e) => e.platform === ht
  );
}
function Lt(s) {
  const t = s?.[as];
  if (!(typeof t != "object" || t === null || Array.isArray(t)))
    return t;
}
function ee(s, t) {
  const { entities: e, climate: n } = Y(s, t);
  if (n !== void 0) {
    const i = Lt(s.states[n]?.attributes);
    if (i !== void 0)
      return i;
  }
  for (const i of e) {
    if (i.entityId === n)
      continue;
    const r = Lt(s.states[i.entityId]?.attributes);
    if (r !== void 0)
      return r;
  }
}
function se(s) {
  if (typeof s == "number" && Number.isFinite(s))
    return s;
  if (typeof s == "string" && s.trim() !== "") {
    const t = Number(s);
    return Number.isFinite(t) ? t : void 0;
  }
}
function et(s) {
  return typeof s == "string" && s !== "" ? s : void 0;
}
function Os(s) {
  return typeof s == "boolean" ? s : void 0;
}
function Ts(s) {
  const t = s?.thresholds;
  if (typeof t != "object" || t === null)
    return {};
  const e = {};
  for (const [n, i] of Object.entries(t))
    e[n] = se(i);
  return e;
}
function ks(s, t) {
  const e = ee(s, t);
  if (e !== void 0)
    return {
      enabled: Os(e.enabled),
      currentGap: se(e.current_gap),
      selectedFanMode: et(e.selected_fan_mode),
      sentFanMode: et(e.sent_fan_mode),
      restMode: et(e.rest_mode),
      thresholds: Ts(e)
    };
}
function zt(s, t) {
  return t === "" ? !1 : ee(s, t) !== void 0 ? !0 : xs(s, t);
}
function Gt(s, t) {
  const e = Y(s, t).deviceId, n = e === void 0 ? void 0 : s.devices?.[e]?.name;
  if (typeof n == "string" && n !== "")
    return n;
  const i = Ss(s, t), r = i === void 0 ? void 0 : s.states[i]?.attributes.friendly_name;
  return typeof r == "string" && r !== "" ? r : t;
}
const P = "—", B = class B extends k {
  constructor() {
    super(), this.thermostatId = "";
  }
  render() {
    const t = this.hass;
    if (t === void 0 || this.thermostatId === "")
      return u;
    const e = ks(t, this.thermostatId);
    return e === void 0 ? this._renderUnavailable(t) : p`
            <h2>${f("widget.title")}</h2>
            <p class="subtitle">${Gt(t, this.thermostatId)}</p>
            ${this._renderBody(e)}
        `;
  }
  _renderUnavailable(t) {
    return p`
            <h2>${f("widget.title")}</h2>
            <p class="subtitle">${Gt(t, this.thermostatId)}</p>
            <p class="empty">${f("widget.waiting")}</p>
        `;
  }
  _renderBody(t) {
    const e = this._renderThresholds(t);
    return t.enabled === !1 ? p`<p class="notice">${f("widget.disabled")}</p>${e}` : p`${this._renderDecision(t)}${e}`;
  }
  _renderDecision(t) {
    return p`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${f("widget.gap")}</th>
                        <td class="value ${this._classOf(t.currentGap)}">
                            ${this._renderGap(t.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${f("widget.selected")}</th>
                        <td class="value ${t.selectedFanMode === void 0 ? "missing" : ""}">
                            ${t.selectedFanMode ?? P}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${f("widget.sent")}</th>
                        <td class="value ${t.sentFanMode === void 0 ? "missing" : ""}">
                            ${t.sentFanMode ?? P}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${f("widget.rest")}</th>
                        <td class="value ${t.restMode === void 0 ? "missing" : ""}">
                            ${t.restMode ?? P}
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
  _renderThresholds(t) {
    const e = Object.entries(t.thresholds);
    return e.length === 0 ? p`` : p`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${f("widget.thresholds")}</th>
                        <th scope="col"></th>
                    </tr>
                </thead>
                <tbody>
                    ${e.map(
      ([n, i]) => this._renderThresholdRow(n, i)
    )}
                </tbody>
            </table>
        `;
  }
  _renderThresholdRow(t, e) {
    return e === void 0 ? p`
                <tr>
                    <th scope="row">${t}</th>
                    <td class="value missing">${P}</td>
                </tr>
            ` : e === 0 ? p`
                <tr>
                    <th scope="row">${t}</th>
                    <td class="value inactive">${f("widget.inactive")}</td>
                </tr>
            ` : p`
            <tr>
                <th scope="row">${t}</th>
                <td class="value">${e}</td>
            </tr>
        `;
  }
  _renderGap(t) {
    if (t === void 0)
      return P;
    const e = this.hass?.config?.unit_system?.temperature, n = t.toFixed(1);
    return e === void 0 ? n : `${n} ${e}`;
  }
  _classOf(t) {
    return t === void 0 ? "missing" : "";
  }
};
B.properties = {
  ...k.properties,
  thermostatId: { attribute: !1, type: String }
}, B.styles = Bt`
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
let rt = B;
const ne = `${U}-widget`, ie = `${U}-config-card`;
function re(s, t) {
  customElements.get(s) === void 0 && customElements.define(s, t);
}
re(ne, rt);
re(ie, it);
Ie();
be({
  id: U,
  translations: V,
  contributions: {
    thermostat_widget: [
      {
        id: `${U}.widget.overview`,
        component: ne,
        size: { columns: 1 },
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: t }) => zt(s, t)
      }
    ],
    thermostat_config: [
      {
        id: `${U}.config.auto_fan`,
        component: ie,
        title: "contribution.card.title",
        icon: "mdi:fan-auto",
        group: xe.features,
        // The card owns its cycle: the dashboard cannot write our fields,
        // so it must draw no save bar of its own.
        save_actions: "component",
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: t }) => zt(s, t)
      }
    ]
  }
});
