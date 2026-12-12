const Se = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], wt = [1, 2, 3, "full"], At = [1, 2, 3];
class xt extends Error {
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
const Et = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], St = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], ne = ["first", "last", "before", "after", "replace", "remove"], Ot = ["order", "priority", "position", "weight"];
function b(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function w(s) {
  return typeof s == "string" && s.trim() !== "";
}
function _(s) {
  return typeof s == "string" ? JSON.stringify(s) : String(s);
}
function Tt(s, e, t) {
  if (!b(s))
    return t.push({ path: e, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const n = Object.keys(s), i = n.filter((a) => !ne.includes(a));
  for (const a of i)
    t.push({ path: `${e}.${a}`, message: `Unknown placement form '${a}', expected one of ${ne.join(", ")}. A numeric order is not supported` });
  const r = n.filter((a) => ne.includes(a));
  if (r.length !== 1)
    return t.push({ path: e, message: `A placement has exactly one form, found ${r.length === 0 ? "none" : r.join(" and ")}` }), !1;
  const o = r[0], l = s[o];
  return (o === "first" || o === "last") && l !== !0 ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be true, got ${_(l)}` }), !1) : o !== "first" && o !== "last" && !w(l) ? (t.push({ path: `${e}.${o}`, message: `The value of '${o}' must be the identifier of a contribution, got ${_(l)}` }), !1) : i.length === 0;
}
function Oe(s, e, t, n) {
  e in s && !w(s[e]) && n.push({ path: `${t}.${e}`, message: `'${e}' must be a non-empty string, got ${_(s[e])}` });
}
function ie(s, e, t, n, i) {
  w(s[e]) || n.push({ path: `${t}.${e}`, message: `'${e}' is required: ${i}` });
}
const B = ["general_config", "thermostat_config"];
function kt(s, e, t, n) {
  B.includes(s) ? e !== "component" && e !== "dashboard" && n.push({ path: t, message: `'save_actions' must be "component" or "dashboard", got ${_(e)}` }) : n.push({ path: t, message: `'save_actions' is only accepted by the contributions of ${B.join(" and ")}` });
}
function Te(s, e, t, n, i) {
  B.includes(s) ? i !== void 0 && n.push({ path: `${t}.${e}`, message: i }) : n.push({ path: `${t}.${e}`, message: `'${e}' is only accepted by the contributions of ${B.join(" and ")}` });
}
const ke = ["global_widget", "thermostat_widget"], Ce = ["columns", "rows"];
function Ct(s, e, t, n) {
  if (!ke.includes(s)) {
    n.push({ path: t, message: `'size' is only accepted by the contributions of ${ke.join(" and ")}` });
    return;
  }
  if (!b(e)) {
    n.push({ path: t, message: `'size' must be an object with 'columns' and 'rows', got ${_(e)}` });
    return;
  }
  for (const i of Object.keys(e).filter((r) => !Ce.includes(r)))
    n.push({ path: `${t}.${i}`, message: `Unknown key '${i}' of 'size', expected ${Ce.join(" or ")}` });
  "columns" in e && !wt.includes(e.columns) && n.push({ path: `${t}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${_(e.columns)}` }), "rows" in e && !At.includes(e.rows) && n.push({ path: `${t}.rows`, message: `'rows' must be 1, 2 or 3, got ${_(e.rows)}` });
}
function Pt(s, e, t, n, i) {
  if (!b(t)) {
    i.push({ path: n, message: "A contribution must be an object" });
    return;
  }
  const r = `${s}.`, o = t.id;
  w(o) ? (!o.startsWith(r) || o.length === r.length) && i.push({ path: `${n}.id`, message: `The identifier ${_(o)} must start with the identifier of the plugin and a dot, followed by a name (${r}<name>)` }) : i.push({ path: `${n}.id`, message: "'id' is required and must be a non-empty string" });
  for (const a of Ot)
    a in t && i.push({ path: `${n}.${a}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let l = !1;
  return "placement" in t && (Tt(t.placement, `${n}.placement`, i), l = b(t.placement) && "remove" in t.placement), "on_missing" in t && t.on_missing !== "last" && t.on_missing !== "skip" && i.push({ path: `${n}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${_(t.on_missing)}` }), "visible" in t && typeof t.visible != "function" && i.push({ path: `${n}.visible`, message: "'visible' must be a function" }), l || (Et.includes(e) && ie(t, "title", n, i, "the key of the title in the translation catalog of the plugin"), St.includes(e) && ie(t, "component", n, i, "the tag name of the custom element"), e === "tab_page" && ie(t, "tab", n, i, "the identifier of the top tab where the entry is shown"), e === "top_tab" && "zone" in t && t.zone !== "start" && t.zone !== "end" && i.push({ path: `${n}.zone`, message: `'zone' must be "start" or "end", got ${_(t.zone)}` }), "save_actions" in t && kt(e, t.save_actions, `${n}.save_actions`, i), "status" in t && Te(e, "status", n, i, typeof t.status == "function" ? void 0 : "'status' must be a function"), "feature" in t && Te(e, "feature", n, i, w(t.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in t && Ct(e, t.size, `${n}.size`, i), Oe(t, "icon", n, i), Oe(t, "group", n, i)), w(o) ? o : void 0;
}
function Nt(s) {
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
    if (!Se.includes(r)) {
      e.push({ path: `contributions.${r}`, message: `Unknown hook '${r}', expected one of ${Se.join(", ")}` });
      continue;
    }
    if (!Array.isArray(o)) {
      e.push({ path: `contributions.${r}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const l = /* @__PURE__ */ new Map();
    o.forEach((a, d) => {
      const c = `contributions.${r}[${d}]`, u = Pt(w(t) ? t : "", r, a, c, e);
      if (u !== void 0) {
        const g = l.get(u);
        g !== void 0 ? e.push({ path: `${c}.id`, message: `The identifier ${_(u)} is already used by contributions.${r}[${g}]` }) : l.set(u, d);
      }
    });
  }
  return e;
}
function Mt(s) {
  const e = Nt(s);
  if (e.length > 0)
    throw new xt(e);
}
class Rt extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const Ut = "VThermUiPluginRegistry";
function It() {
  const s = globalThis[Ut];
  if (s === void 0)
    throw new Rt();
  return s;
}
function Dt(s) {
  Mt(s), It().register(s);
}
function le(s) {
  return s.trim().toLowerCase().replace(/_/g, "-");
}
function Pe(s) {
  const e = le(s), t = e.split("-")[0] ?? e;
  return [...new Set([e, t, "en"].filter((n) => n !== ""))];
}
function Lt(s) {
  return typeof s == "function";
}
function Ht(s) {
  const e = Object.keys(s), t = s.default, n = Object.prototype.toString.call(s) === "[object Module]" && "default" in s, i = e.length === 1 && e[0] === "default" && typeof t == "object" && t !== null && typeof t.other != "string";
  return n || i ? t : s;
}
function jt(s, e, t) {
  const n = new Intl.PluralRules(e).select(t);
  return s[n] ?? s.other;
}
function zt(s, e = {}) {
  const t = /* @__PURE__ */ new Map([["en", s]]), n = /* @__PURE__ */ new Map();
  for (const [d, c] of Object.entries(e))
    Lt(c) ? n.set(le(d), c) : t.set(le(d), c);
  const i = [], r = /* @__PURE__ */ new Set();
  let o = "en";
  const l = (d) => {
    const c = `${d.code}|${d.language}|${d.key}|${d.detail ?? ""}`;
    r.has(c) || (r.add(c), i.push(d));
  }, a = (d, c, u = {}) => {
    const g = Pe(d);
    for (const m of g) {
      const y = t.get(m)?.[c];
      if (y === void 0)
        continue;
      m === "en" && g.some(($) => $ !== "en" && t.has($)) && l({ code: "fallback", language: d, key: c });
      let se;
      if (typeof y == "string")
        se = y;
      else {
        const $ = u.count;
        typeof $ != "number" && l({ code: "missing_param", language: d, key: c, detail: "count" }), se = jt(y, m, typeof $ == "number" ? $ : Number.NaN);
      }
      return se.replace(/\{(\w+)\}/g, ($, xe) => {
        const Ee = u[xe];
        return Ee === void 0 ? (l({ code: "missing_param", language: d, key: c, detail: xe }), $) : String(Ee);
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
      o = d, await Promise.all(Pe(d).filter((c) => n.has(c) && !t.has(c)).map(async (c) => {
        try {
          const u = await n.get(c)();
          t.set(c, Ht(u));
        } catch (u) {
          n.delete(c), l({ code: "load_failed", language: c, key: "", detail: u instanceof Error ? u.message : String(u) });
        }
      }));
    },
    resolve: a,
    get warnings() {
      return i;
    }
  };
}
const Ft = {
  features: "core:features"
}, Gt = "versatile_thermostat", Ne = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function qt(s, e) {
  const t = s.devices, n = s.entities;
  if (t === void 0 || n === void 0 || typeof e != "string" || e === "")
    return Ne;
  const i = Object.values(t).find((a) => (a.identifiers ?? []).some((d) => d[0] === Gt && d[1] === e));
  if (i === void 0)
    return Ne;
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
const Kt = ["sensor", "binary_sensor"];
function Me(s) {
  const e = s.domains ?? [], t = s.device_classes ?? [];
  if (t.length === 0)
    return e.length === 0 ? void 0 : [{ domain: [...e] }];
  const n = s.device_class_domains ?? Kt, i = e.length === 0 ? [...n] : e.filter((o) => n.includes(o)), r = e.filter((o) => !n.includes(o));
  return [
    ...i.length === 0 ? [] : [{ domain: i, device_class: [...t] }],
    ...r.length === 0 ? [] : [{ domain: r }]
  ];
}
function M(s, e) {
  return e === void 0 ? {} : { [s]: e };
}
function Bt(s) {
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
      return { entity: { ...M("filter", Me(s)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: s.reorder ?? !0, ...M("filter", Me(s)) } };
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
const Qe = [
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
], Vt = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), et = () => Qe.filter((s) => !Vt.has(s)), Re = ["ha-spinner", "ha-circular-progress"], Wt = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let Ue;
function re(s = customElements) {
  const e = [...Qe, ...Re], t = Object.fromEntries(e.map((n) => [n, s.get(n) !== void 0]));
  return { loaded: t["ha-selector"], defined: t, spinner: Re.find((n) => t[n]) };
}
const Yt = (s) => et().every((e) => s.defined[e]) && s.spinner !== void 0, Ie = (s) => new Promise((e) => setTimeout(e, s));
async function Xt(s) {
  try {
    const e = document.createElement("partial-panel-resolver");
    if (typeof e.getRoutes != "function")
      return;
    await e.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await s.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function Zt(s, e) {
  const t = re(s);
  if (Yt(t) || !Wt.some((r) => s.get(r) !== void 0))
    return t;
  const n = et().filter((r) => !t.defined[r]), i = Promise.all(n.map((r) => s.whenDefined(r)));
  return await Promise.race([i, Ie(e)]), re(s).loaded || (await Xt(s), await Promise.race([s.whenDefined("ha-selector"), Ie(e / 2)])), re(s);
}
function Jt(s = {}) {
  return Ue ??= Zt(s.registry ?? customElements, s.timeout ?? 1e4), Ue;
}
const K = globalThis, pe = K.ShadowRoot && (K.ShadyCSS === void 0 || K.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, ge = /* @__PURE__ */ Symbol(), De = /* @__PURE__ */ new WeakMap();
let tt = class {
  constructor(e, t, n) {
    if (this._$cssResult$ = !0, n !== ge) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (pe && e === void 0) {
      const n = t !== void 0 && t.length === 1;
      n && (e = De.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && De.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const Qt = (s) => new tt(typeof s == "string" ? s : s + "", void 0, ge), st = (s, ...e) => {
  const t = s.length === 1 ? s[0] : e.reduce((n, i, r) => n + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + s[r + 1], s[0]);
  return new tt(t, s, ge);
}, es = (s, e) => {
  if (pe) s.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const n = document.createElement("style"), i = K.litNonce;
    i !== void 0 && n.setAttribute("nonce", i), n.textContent = t.cssText, s.appendChild(n);
  }
}, Le = pe ? (s) => s : (s) => s instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const n of e.cssRules) t += n.cssText;
  return Qt(t);
})(s) : s;
const { is: ts, defineProperty: ss, getOwnPropertyDescriptor: ns, getOwnPropertyNames: is, getOwnPropertySymbols: rs, getPrototypeOf: os } = Object, Z = globalThis, He = Z.trustedTypes, as = He ? He.emptyScript : "", cs = Z.reactiveElementPolyfillSupport, D = (s, e) => s, he = { toAttribute(s, e) {
  switch (e) {
    case Boolean:
      s = s ? as : null;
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
} }, nt = (s, e) => !ts(s, e), je = { attribute: !0, type: String, converter: he, reflect: !1, useDefault: !1, hasChanged: nt };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), Z.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let T = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = je) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const n = /* @__PURE__ */ Symbol(), i = this.getPropertyDescriptor(e, n, t);
      i !== void 0 && ss(this.prototype, e, i);
    }
  }
  static getPropertyDescriptor(e, t, n) {
    const { get: i, set: r } = ns(this.prototype, e) ?? { get() {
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
    return this.elementProperties.get(e) ?? je;
  }
  static _$Ei() {
    if (this.hasOwnProperty(D("elementProperties"))) return;
    const e = os(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(D("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(D("properties"))) {
      const t = this.properties, n = [...is(t), ...rs(t)];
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
      for (const i of n) t.unshift(Le(i));
    } else e !== void 0 && t.push(Le(e));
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
    return es(e, this.constructor.elementStyles), e;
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
      const r = (n.converter?.toAttribute !== void 0 ? n.converter : he).toAttribute(t, n.type);
      this._$Em = e, r == null ? this.removeAttribute(i) : this.setAttribute(i, r), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const n = this.constructor, i = n._$Eh.get(e);
    if (i !== void 0 && this._$Em !== i) {
      const r = n.getPropertyOptions(i), o = typeof r.converter == "function" ? { fromAttribute: r.converter } : r.converter?.fromAttribute !== void 0 ? r.converter : he;
      this._$Em = i;
      const l = o.fromAttribute(t, r.type);
      this[i] = l ?? this._$Ej?.get(i) ?? l, this._$Em = null;
    }
  }
  requestUpdate(e, t, n, i = !1, r) {
    if (e !== void 0) {
      const o = this.constructor;
      if (i === !1 && (r = this[e]), n ??= o.getPropertyOptions(e), !((n.hasChanged ?? nt)(r, t) || n.useDefault && n.reflect && r === this._$Ej?.get(e) && !this.hasAttribute(o._$Eu(e, n)))) return;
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
T.elementStyles = [], T.shadowRootOptions = { mode: "open" }, T[D("elementProperties")] = /* @__PURE__ */ new Map(), T[D("finalized")] = /* @__PURE__ */ new Map(), cs?.({ ReactiveElement: T }), (Z.reactiveElementVersions ??= []).push("2.1.2");
const me = globalThis, ze = (s) => s, V = me.trustedTypes, Fe = V ? V.createPolicy("lit-html", { createHTML: (s) => s }) : void 0, it = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, rt = "?" + v, ds = `<${rt}>`, O = document, j = () => O.createComment(""), z = (s) => s === null || typeof s != "object" && typeof s != "function", _e = Array.isArray, ls = (s) => _e(s) || typeof s?.[Symbol.iterator] == "function", oe = `[ 	
\f\r]`, R = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Ge = /-->/g, qe = />/g, A = RegExp(`>|${oe}(?:([^\\s"'>=/]+)(${oe}*=${oe}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Ke = /'/g, Be = /"/g, ot = /^(?:script|style|textarea|title)$/i, hs = (s) => (e, ...t) => ({ _$litType$: s, strings: e, values: t }), f = hs(1), C = /* @__PURE__ */ Symbol.for("lit-noChange"), p = /* @__PURE__ */ Symbol.for("lit-nothing"), Ve = /* @__PURE__ */ new WeakMap(), S = O.createTreeWalker(O, 129);
function at(s, e) {
  if (!_e(s) || !s.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Fe !== void 0 ? Fe.createHTML(e) : e;
}
const us = (s, e) => {
  const t = s.length - 1, n = [];
  let i, r = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", o = R;
  for (let l = 0; l < t; l++) {
    const a = s[l];
    let d, c, u = -1, g = 0;
    for (; g < a.length && (o.lastIndex = g, c = o.exec(a), c !== null); ) g = o.lastIndex, o === R ? c[1] === "!--" ? o = Ge : c[1] !== void 0 ? o = qe : c[2] !== void 0 ? (ot.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : c[3] !== void 0 && (o = A) : o === A ? c[0] === ">" ? (o = i ?? R, u = -1) : c[1] === void 0 ? u = -2 : (u = o.lastIndex - c[2].length, d = c[1], o = c[3] === void 0 ? A : c[3] === '"' ? Be : Ke) : o === Be || o === Ke ? o = A : o === Ge || o === qe ? o = R : (o = A, i = void 0);
    const m = o === A && s[l + 1].startsWith("/>") ? " " : "";
    r += o === R ? a + ds : u >= 0 ? (n.push(d), a.slice(0, u) + it + a.slice(u) + v + m) : a + v + (u === -2 ? l : m);
  }
  return [at(s, r + (s[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), n];
};
class F {
  constructor({ strings: e, _$litType$: t }, n) {
    let i;
    this.parts = [];
    let r = 0, o = 0;
    const l = e.length - 1, a = this.parts, [d, c] = us(e, t);
    if (this.el = F.createElement(d, n), S.currentNode = this.el.content, t === 2 || t === 3) {
      const u = this.el.content.firstChild;
      u.replaceWith(...u.childNodes);
    }
    for (; (i = S.nextNode()) !== null && a.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const u of i.getAttributeNames()) if (u.endsWith(it)) {
          const g = c[o++], m = i.getAttribute(u).split(v), y = /([.?@])?(.*)/.exec(g);
          a.push({ type: 1, index: r, name: y[2], strings: m, ctor: y[1] === "." ? ps : y[1] === "?" ? gs : y[1] === "@" ? ms : J }), i.removeAttribute(u);
        } else u.startsWith(v) && (a.push({ type: 6, index: r }), i.removeAttribute(u));
        if (ot.test(i.tagName)) {
          const u = i.textContent.split(v), g = u.length - 1;
          if (g > 0) {
            i.textContent = V ? V.emptyScript : "";
            for (let m = 0; m < g; m++) i.append(u[m], j()), S.nextNode(), a.push({ type: 2, index: ++r });
            i.append(u[g], j());
          }
        }
      } else if (i.nodeType === 8) if (i.data === rt) a.push({ type: 2, index: r });
      else {
        let u = -1;
        for (; (u = i.data.indexOf(v, u + 1)) !== -1; ) a.push({ type: 7, index: r }), u += v.length - 1;
      }
      r++;
    }
  }
  static createElement(e, t) {
    const n = O.createElement("template");
    return n.innerHTML = e, n;
  }
}
function P(s, e, t = s, n) {
  if (e === C) return e;
  let i = n !== void 0 ? t._$Co?.[n] : t._$Cl;
  const r = z(e) ? void 0 : e._$litDirective$;
  return i?.constructor !== r && (i?._$AO?.(!1), r === void 0 ? i = void 0 : (i = new r(s), i._$AT(s, t, n)), n !== void 0 ? (t._$Co ??= [])[n] = i : t._$Cl = i), i !== void 0 && (e = P(s, i._$AS(s, e.values), i, n)), e;
}
class fs {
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
        a.type === 2 ? d = new G(r, r.nextSibling, this, e) : a.type === 1 ? d = new a.ctor(r, a.name, a.strings, this, e) : a.type === 6 && (d = new _s(r, this, e)), this._$AV.push(d), a = n[++l];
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
    this.type = 2, this._$AH = p, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = i, this._$Cv = i?.isConnected ?? !0;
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
    e = P(this, e, t), z(e) ? e === p || e == null || e === "" ? (this._$AH !== p && this._$AR(), this._$AH = p) : e !== this._$AH && e !== C && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : ls(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== p && z(this._$AH) ? this._$AA.nextSibling.data = e : this.T(O.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: n } = e, i = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = F.createElement(at(n.h, n.h[0]), this.options)), n);
    if (this._$AH?._$AD === i) this._$AH.p(t);
    else {
      const r = new fs(i, this), o = r.u(this.options);
      r.p(t), this.T(o), this._$AH = r;
    }
  }
  _$AC(e) {
    let t = Ve.get(e.strings);
    return t === void 0 && Ve.set(e.strings, t = new F(e)), t;
  }
  k(e) {
    _e(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let n, i = 0;
    for (const r of e) i === t.length ? t.push(n = new G(this.O(j()), this.O(j()), this, this.options)) : n = t[i], n._$AI(r), i++;
    i < t.length && (this._$AR(n && n._$AB.nextSibling, i), t.length = i);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const n = ze(e).nextSibling;
      ze(e).remove(), e = n;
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
    this.type = 1, this._$AH = p, this._$AN = void 0, this.element = e, this.name = t, this._$AM = i, this.options = r, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(new String()), this.strings = n) : this._$AH = p;
  }
  _$AI(e, t = this, n, i) {
    const r = this.strings;
    let o = !1;
    if (r === void 0) e = P(this, e, t, 0), o = !z(e) || e !== this._$AH && e !== C, o && (this._$AH = e);
    else {
      const l = e;
      let a, d;
      for (e = r[0], a = 0; a < r.length - 1; a++) d = P(this, l[n + a], t, a), d === C && (d = this._$AH[a]), o ||= !z(d) || d !== this._$AH[a], d === p ? e = p : e !== p && (e += (d ?? "") + r[a + 1]), this._$AH[a] = d;
    }
    o && !i && this.j(e);
  }
  j(e) {
    e === p ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class ps extends J {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === p ? void 0 : e;
  }
}
class gs extends J {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== p);
  }
}
class ms extends J {
  constructor(e, t, n, i, r) {
    super(e, t, n, i, r), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = P(this, e, t, 0) ?? p) === C) return;
    const n = this._$AH, i = e === p && n !== p || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, r = e !== p && (n === p || i);
    i && this.element.removeEventListener(this.name, this, n), r && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class _s {
  constructor(e, t, n) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    P(this, e);
  }
}
const ys = me.litHtmlPolyfillSupport;
ys?.(F, G), (me.litHtmlVersions ??= []).push("3.3.3");
const $s = (s, e, t) => {
  const n = t?.renderBefore ?? e;
  let i = n._$litPart$;
  if (i === void 0) {
    const r = t?.renderBefore ?? null;
    n._$litPart$ = i = new G(e.insertBefore(j(), r), r, void 0, t ?? {});
  }
  return i._$AI(s), i;
};
const ye = globalThis;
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
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = $s(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return C;
  }
}
L._$litElement$ = !0, L.finalized = !0, ye.litElementHydrateSupport?.({ LitElement: L });
const vs = ye.litElementPolyfillSupport;
vs?.({ LitElement: L });
(ye.litElementVersions ??= []).push("4.2.2");
const ct = {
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
  "config.scope": "Configuration scope",
  "config.scope.global": "This thermostat uses the central configuration. Create a dedicated configuration to customise its settings.",
  "config.scope.dedicated": "These settings come from a configuration dedicated to this thermostat.",
  "config.scope.enable": "Personalise this thermostat",
  "config.scope.disable": "Use the central configuration",
  "config.scope.pending": "Switching scope…",
  "config.scope.immediate": "The scope change takes effect immediately, without waiting for a save.",
  "config.readonly": "The fields are read-only while using the central configuration.",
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
  "error.not_applied": "This setting has no control to be applied to yet.",
  "error.no_config_entry": "No dedicated configuration entry owns the settings of this thermostat.",
  "error.last_config_entry": "This is the only Auto Fan configuration entry and cannot be removed from here.",
  "error.unauthorized": "Only an administrator may change this configuration.",
  "error.unknown": "The configuration could not be saved."
}, bs = {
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
  "config.scope": "Provenance de la configuration",
  "config.scope.global": "Ce thermostat utilise la configuration centrale. Créez une configuration dédiée pour personnaliser ses réglages.",
  "config.scope.dedicated": "Ces réglages viennent d'une configuration dédiée à ce thermostat.",
  "config.scope.enable": "Personnaliser ce thermostat",
  "config.scope.disable": "Revenir à la configuration centrale",
  "config.scope.pending": "Bascule en cours…",
  "config.scope.immediate": "La bascule prend effet immédiatement, sans attendre un enregistrement.",
  "config.readonly": "Les champs sont en lecture seule tant que la configuration centrale est utilisée.",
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
  "error.not_applied": "Ce réglage n'a pas encore de contrôle auquel s'appliquer.",
  "error.no_config_entry": "Aucune entrée de configuration dédiée ne porte les réglages de ce thermostat.",
  "error.last_config_entry": "C'est la seule entrée de configuration Auto Fan ; elle ne peut pas être supprimée depuis cette page.",
  "error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
  "error.unknown": "La configuration n'a pas pu être enregistrée."
}, W = zt(ct, { fr: bs }), h = W.t;
function ws(s) {
  return s in ct;
}
function k(s, e) {
  return ws(s) ? h(s) : h(e);
}
const Ae = class Ae extends L {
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
Ae.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean }
};
let N = Ae;
const H = "auto_fan", Q = "vtherm_auto_fan_extended", As = "auto_fan", dt = "threshold.", lt = "enabled", $e = "rest_mode", E = "exclusion_patterns", ht = "fan_mode_select_entity", ut = "number", xs = "select", Es = "entity", Ss = "boolean", Os = "text_list", Ts = `${Q}/config/get`, ks = `${Q}/config/save`, Cs = `${Q}/config/scope`, ae = "global", Ps = "dedicated";
function ee(s) {
  return s.startsWith(dt);
}
function ft(s) {
  return ee(s) ? s.slice(dt.length) : s;
}
const ve = "group.thresholds", be = "group.control", we = "group.general", pt = "group.exclusions", Ns = /* @__PURE__ */ new Set([lt, $e]), Ms = /* @__PURE__ */ new Set([E]);
function gt(s) {
  return ee(s) ? ve : Ns.has(s) ? be : Ms.has(s) ? pt : we;
}
const Rs = {
  [lt]: 0,
  [$e]: 1
};
function We(s) {
  return Rs[s] ?? 0;
}
const Us = {
  [be]: "config.group.control",
  [ve]: "config.group.thresholds",
  [we]: "config.group.general"
};
async function Is(s, e) {
  return s.callWS({
    type: Ts,
    thermostat: e
  });
}
async function Ds(s, e, t) {
  return s.callWS({
    type: ks,
    thermostat: e,
    values: t
  });
}
async function Ls(s, e, t) {
  return s.callWS({
    type: Cs,
    thermostat: e,
    scope: t
  });
}
function ce(s) {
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
function Ye(s, e) {
  return s.states[e];
}
function te(s, e) {
  try {
    return qt(s, e);
  } catch {
    return { deviceId: void 0, entities: [], climate: void 0, byKey: {} };
  }
}
function mt(s, e) {
  return te(s, e).climate;
}
function Hs(s, e) {
  return e === "" ? !1 : te(s, e).entities.some(
    (t) => t.platform === Q
  );
}
function Xe(s) {
  const e = s?.[As];
  if (!(typeof e != "object" || e === null || Array.isArray(e)))
    return e;
}
function _t(s, e) {
  const { entities: t, climate: n } = te(s, e);
  if (n !== void 0) {
    const i = Xe(s.states[n]?.attributes);
    if (i !== void 0)
      return i;
  }
  for (const i of t) {
    if (i.entityId === n)
      continue;
    const r = Xe(s.states[i.entityId]?.attributes);
    if (r !== void 0)
      return r;
  }
}
function x(s) {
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
function js(s) {
  return typeof s == "boolean" ? s : void 0;
}
function zs(s) {
  const e = s?.thresholds;
  if (typeof e != "object" || e === null)
    return {};
  const t = {};
  for (const [n, i] of Object.entries(e))
    t[n] = x(i);
  return t;
}
function Fs(s, e) {
  const t = _t(s, e);
  if (t !== void 0)
    return {
      enabled: js(t.enabled),
      currentTemperature: x(t.current_temperature),
      targetTemperature: x(t.target_temperature),
      currentGap: x(t.current_gap),
      selectedFanMode: q(t.selected_fan_mode),
      sentFanMode: q(t.sent_fan_mode),
      restMode: q(t.rest_mode),
      thresholds: zs(t),
      effectiveHysteresis: x(t.effective_hysteresis),
      effectiveMinDelay: x(t.effective_min_delay),
      withheldFanMode: q(t.withheld_fan_mode),
      withheldRemainingSeconds: x(t.withheld_remaining_seconds)
    };
}
function Ze(s, e) {
  return e === "" ? !1 : _t(s, e) !== void 0 ? !0 : Hs(s, e);
}
function Je(s, e) {
  const t = te(s, e).deviceId, n = t === void 0 ? void 0 : s.devices?.[t]?.name;
  if (typeof n == "string" && n !== "")
    return n;
  const i = mt(s, e), r = i === void 0 ? void 0 : s.states[i]?.attributes.friendly_name;
  return typeof r == "string" && r !== "" ? r : e;
}
function Gs(s) {
  switch (s.kind) {
    case ut:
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
    case Ss:
      return { type: "boolean", key: s.key };
    case Os:
      return { type: "text_list", key: s.key };
    case xs:
      return { type: "select", key: s.key, options: qs(s) };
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
function qs(s) {
  return (s.options ?? []).map((e) => ({ value: e, label: e }));
}
function Ks(s) {
  return Bt(Gs(s));
}
const Bs = { text: {} };
function yt(s) {
  if (ee(s.key))
    return h("config.threshold.label", { mode: ft(s.key) });
  const e = `config.field.${s.key}`;
  return k(e, "config.title");
}
function Vs(s) {
  return s.kind === ut && gt(s.key) === we ? yt(s) : void 0;
}
function Ws(s, e) {
  return Array.isArray(s) && Array.isArray(e) ? s.length === e.length && s.every((t, n) => t === e[n]) : s === e;
}
function Ys(s, e) {
  if (s.kind !== "number")
    return e === void 0 ? null : e;
  if (e === "" || e === void 0 || e === null)
    return null;
  const t = typeof e == "number" ? e : Number(e);
  return Number.isFinite(t) ? Number.isInteger(s.step) ? Math.round(t) : t : null;
}
function U(s) {
  const e = s[E];
  return Array.isArray(e) ? e.filter((t) => typeof t == "string") : [];
}
function Xs(s) {
  return s.filter((e) => e !== "");
}
function de(s) {
  const e = s[ht];
  return typeof e == "string" && e !== "" ? e : null;
}
function Zs(s) {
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
      return p;
    if (this._loadError !== void 0)
      return this._renderLoadError();
    const t = this._payload;
    return t === void 0 ? f`<ha-card>
                <div class="card-content"><p class="empty">${h("config.loading")}</p></div>
            </ha-card>` : t.fields.length === 0 ? f`<ha-card>
                <div class="card-content"><p class="empty">${h("config.empty")}</p></div>
            </ha-card>` : f`
            <ha-card>
                <div class="card-content">
                    <h2>${h("config.title")}</h2>
                    ${this._renderScope(t)} ${this._renderNotice()}
                    ${this._renderGroups(t)}
                </div>
                ${this._renderActions(t)}
            </ha-card>
        `;
  }
  // ---------------------------------------------------------------- state
  get _target() {
    return this.thermostatId === "" ? null : this.thermostatId;
  }
  /** Whether the fields are read-only because no dedicated config entry owns them. */
  get _readOnly() {
    return this._payload === void 0 ? !0 : this._payload.entry_id === null || this._payload.scope === ae;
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
    return de(this._draft) !== de(this._values);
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
    const e = de(this._draft);
    if (e !== null && this.hass !== void 0) {
      const t = Ye(this.hass, e);
      if (t !== void 0 && t.state !== "unavailable" && t.state !== "unknown") {
        const i = Zs(t.attributes);
        if (i.length > 0)
          return i;
      }
      const n = mt(this.hass, this.thermostatId);
      if (n !== void 0) {
        const i = Ye(this.hass, n)?.attributes.fan_modes;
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
    const e = this._payload?.fields ?? [], t = e.find((n) => n.key === $e);
    return t?.options !== void 0 && t.options.length > 0 ? t.options : e.filter((n) => ee(n.key)).map((n) => ft(n.key));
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
      const i = t === E ? Xs(U(this._draft)) : n;
      i !== void 0 && !Ws(i, this._values[t]) && (e[t] = i);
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
        const t = await Is(e, this._target);
        this._apply(t), this._notice = void 0, this._loadError = void 0;
      } catch (t) {
        this._loadError = k(
          `error.${ce(t) ?? ""}`,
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
          text: k(`error.${ce(n) ?? ""}`, "error.unknown")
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
      this._apply(e), this._notice = { kind: "success", text: h("config.notice.saved") };
      return;
    }
    this._payload = e, this._errors = e.errors, this._notice = void 0;
  }
  _discard() {
    this._draft = { ...this._values }, this._errors = {}, this._notice = void 0, this.requestUpdate();
  }
  async _toggleScope(e) {
    const t = this.hass, n = this._payload?.thermostat ?? this._target;
    if (!(t === void 0 || n === null || this._busy)) {
      this._busy = !0, this._notice = void 0, this.requestUpdate();
      try {
        const i = await Ls(t, n, e);
        this._apply(i);
      } catch (i) {
        this._notice = {
          kind: "error",
          text: k(`error.${ce(i) ?? ""}`, "error.unknown")
        };
      }
      this._busy = !1, this.requestUpdate();
    }
  }
  // --------------------------------------------------------------- render
  /** Tell where the values come from, and offer creating/removing a dedicated entry. */
  _renderScope(e) {
    const t = e.entry_id === null || e.scope === ae, n = h(
      t ? "config.scope.global" : "config.scope.dedicated"
    ), i = e.thermostat !== null && (t || e.can_revert === !0), r = t ? Ps : ae;
    return f`
            <h3>${h("config.scope")}</h3>
            <p class="scope-text">${n}</p>
            ${t ? f`<p class="scope-hint">${h("config.readonly")}</p>` : p}
            ${i ? f`
                      <div class="scope-actions">
                          <button
                              class=${t ? "primary scope-toggle" : "scope-toggle"}
                              ?disabled=${this._busy}
                              @click=${() => {
      this._toggleScope(r);
    }}
                          >
                              ${this._busy ? h("config.scope.pending") : h(
      t ? "config.scope.enable" : "config.scope.disable"
    )}
                          </button>
                      </div>
                      <p class="scope-hint">${h("config.scope.immediate")}</p>
                  ` : p}
        `;
  }
  _renderLoadError() {
    return f`
            <ha-card>
                <div class="card-content">
                    <p class="notice error">${this._loadError}</p>
                </div>
                <div class="card-actions">
                    <button class="primary" @click=${() => {
      this._reload();
    }}>
                        ${h("config.action.retry")}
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
    return e === void 0 ? p : f`<p class="notice ${e.kind}">${e.text}</p>`;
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
      const r = gt(i.key), o = t.get(r);
      o === void 0 ? t.set(r, [i]) : o.push(i);
    }
    const n = [be, ve, ...t.keys()].filter(
      (i, r, o) => t.has(i) && o.indexOf(i) === r
    );
    return f`${n.map((i) => {
      const o = (t.get(i) ?? []).slice().sort((l, a) => We(l.key) - We(a.key));
      return this._renderGroup(i, o);
    })}`;
  }
  _renderGroup(e, t) {
    if (e === pt)
      return this._renderPatterns();
    const n = Us[e];
    return f`
            ${n === void 0 ? p : f`<h3>${h(n)}</h3>`}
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
    const e = U(this._draft), t = e.length === 0 ? [""] : e, n = this._errors[E];
    return f`
            <div class="pattern-row">
                ${t.map((i, r) => this._renderPattern(i, r))}
            </div>
            <div class="pattern-row-actions">
                <button
                    ?disabled=${this._readOnly || this._busy}
                    @click=${() => this._onPatternAdded()}
                >
                    ${h("config.action.add_pattern")}
                </button>
            </div>
            ${n === void 0 ? p : f`<span class="error"
                      >${k(`error.${n}`, "error.unknown")}</span
                  >`}
        `;
  }
  _renderPattern(e, t) {
    return f`
            <div class="pattern">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${Bs}
                    .value=${e}
                    .label=${h("config.pattern.label", { index: t + 1 })}
                    .disabled=${this._readOnly || this._busy}
                    .required=${!1}
                    @value-changed=${(n) => this._onPatternChanged(t, n.detail.value)}
                ></ha-selector>
                <button
                    type="button"
                    class="pattern-remove"
                    aria-label=${h("config.action.remove_pattern")}
                    title=${h("config.action.remove_pattern")}
                    ?disabled=${this._readOnly || this._busy}
                    @click=${() => this._onPatternRemoved(t)}
                >
                    ×
                </button>
            </div>
        `;
  }
  _onPatternChanged(e, t) {
    const n = [...U(this._draft)];
    n[e] = typeof t == "string" ? t : "", this._writePatterns(n);
  }
  _onPatternAdded() {
    this._writePatterns([...U(this._draft), ""]);
  }
  /**
   * Remove one block.
   *
   * Removing the last block leaves an empty list rather than an absent key,
   * so the save clears the patterns instead of leaving them unmentioned.
   */
  _onPatternRemoved(e) {
    const t = [...U(this._draft)];
    t.splice(e, 1), this._writePatterns(t);
  }
  _writePatterns(e) {
    if (this._draft = { ...this._draft, [E]: e }, this._errors[E] !== void 0) {
      const t = { ...this._errors };
      delete t[E], this._errors = t;
    }
    this._notice = void 0, this.requestUpdate();
  }
  /**
   * Draw one editable field.
   *
   * The label of the control is `labelOf`, the name of the setting as Home
   * Assistant shows it. A control that would hide that label inside its own
   * box gets it drawn above instead, by `titleOf`; the others draw it
   * themselves, so a field names itself the same way everywhere in the card
   * and is never named twice.
   *
   * `.required` is bound explicitly because `ha-selector` defaults it to
   * `true`: left unbound, every field would be drawn with a required marker,
   * and Home Assistant's picker also hides its clear button while a field is
   * required, which would make a stored value impossible to remove here.
   * Nothing in this card is required — a value the integration refuses is
   * answered by the save, not by the control.
   */
  _renderField(e) {
    const t = this._errors[e.key], n = this._draft[e.key], i = Vs(e);
    return f`
            <div class="field">
                ${i === void 0 ? p : f`<span class="field-title">${i}</span>`}
                <ha-selector
                    .hass=${this.hass}
                    .selector=${Ks(e)}
                    .value=${n}
                    .label=${yt(e)}
                    .disabled=${this._readOnly || this._busy}
                    .required=${!1}
                    @value-changed=${(r) => this._onFieldChanged(e, r.detail.value)}
                ></ha-selector>
                ${e.key === ht ? this._renderStaleModes() : p}
                ${t === void 0 ? p : f`<span class="error">${k(`error.${t}`, "error.unknown")}</span>`}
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
      return p;
    const e = this._draftModes;
    return f`
            <p class="notice info">${h("config.notice.save_to_apply")}</p>
            ${e.length === 0 ? p : f`<p class="notice info">
                      ${h("config.notice.draft_modes", { modes: e.join(", ") })}
                  </p>`}
        `;
  }
  _onFieldChanged(e, t) {
    if (this._draft = { ...this._draft, [e.key]: Ys(e, t) }, this._errors[e.key] !== void 0) {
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
    const t = this._dirty && !this._busy && !this._readOnly && e.thermostat !== null;
    return f`
            <div class="card-actions">
                ${this._dirty ? f`<span class="unsaved">${h("config.notice.unsaved")}</span>` : p}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy || this._readOnly}
                    @click=${() => this._discard()}
                >
                    ${h("config.action.discard")}
                </button>
                <button
                    class="primary save"
                    ?disabled=${!t}
                    @click=${() => {
      this._save();
    }}
                >
                    ${this._busy ? h("config.action.saving") : h("config.action.save")}
                </button>
            </div>
        `;
  }
};
Y.properties = {
  ...N.properties,
  thermostatId: { attribute: !1, type: String }
}, Y.styles = st`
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
            /* A boxed number floats its label inside its box, where an entity
               picker draws one above its own. The card draws that leading line
               for the boxed numbers so that the controls of a row start at the
               same offset. The text stays as Home Assistant writes it: no
               uppercase and no letter spacing, unlike the headings. The
               metrics below are the ones of Home Assistant's own label, so a
               titled field and a self-labelled one line up to the pixel. */
            display: block;
            margin: 0 0 8px;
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
            align-items: center;
            gap: 4px;
            margin: 0 0 12px;
            min-width: 0;
        }
        .pattern ha-selector {
            flex: 1 1 auto;
            min-width: 0;
        }
        .pattern-remove {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex: 0 0 auto;
            width: 32px;
            height: 32px;
            padding: 0;
            border: none;
            border-radius: 50%;
            font-size: 1.25rem;
            line-height: 1;
            color: var(--secondary-text-color);
        }
        .pattern-remove:hover:not(:disabled) {
            background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
            color: var(--primary-text-color);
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
        .scope-text {
            margin: 8px 0 4px;
            color: var(--secondary-text-color);
        }
        .scope-hint {
            margin: 0 0 8px;
            color: var(--secondary-text-color);
            font-size: 0.875rem;
        }
        .scope-actions {
            margin: 8px 0 12px;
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
let ue = Y;
const I = "—";
function Js(s) {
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
      return p;
    const t = Fs(e, this.thermostatId);
    return t === void 0 ? this._renderUnavailable(e) : f`
            <h2>${h("widget.title")}</h2>
            <p class="subtitle">${Je(e, this.thermostatId)}</p>
            ${this._renderBody(t)}
        `;
  }
  _renderUnavailable(e) {
    return f`
            <h2>${h("widget.title")}</h2>
            <p class="subtitle">${Je(e, this.thermostatId)}</p>
            <p class="empty">${h("widget.waiting")}</p>
        `;
  }
  _renderBody(e) {
    const t = this._renderThresholds(e);
    return e.enabled === !1 ? f`<p class="notice">${h("widget.disabled")}</p>${t}` : f`${this._renderDecision(e)}${t}`;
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
    return f`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${h("widget.current_temperature")}</th>
                        <td class="value ${this._classOf(e.currentTemperature)}">
                            ${this._renderTemperature(e.currentTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${h("widget.target_temperature")}</th>
                        <td class="value ${this._classOf(e.targetTemperature)}">
                            ${this._renderTemperature(e.targetTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${h("widget.gap")}</th>
                        <td class="value ${this._classOf(e.currentGap)}">
                            ${this._renderGap(e.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${h("widget.selected")}</th>
                        <td class="value ${e.selectedFanMode === void 0 ? "missing" : ""}">
                            ${e.selectedFanMode ?? I}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${h("widget.sent")}</th>
                        <td class="value ${e.sentFanMode === void 0 ? "missing" : ""}">
                            ${e.sentFanMode ?? I}
                        </td>
                    </tr>
                    ${this._renderWithheld(e)}
                    <tr>
                        <th scope="row">${h("widget.rest")}</th>
                        <td class="value ${e.restMode === void 0 ? "missing" : ""}">
                            ${e.restMode ?? I}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${h("widget.hysteresis")}</th>
                        <td class="value ${this._classOf(e.effectiveHysteresis)}">
                            ${this._renderHysteresis(e.effectiveHysteresis)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${h("widget.min_delay")}</th>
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
    return f`
            <tr>
                <th scope="row">${h("widget.withheld")}</th>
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
    const t = Js(e.thresholds);
    return t.length === 0 ? f`` : f`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${h("widget.thresholds")}</th>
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
    return t === 0 ? f`
                <tr>
                    <th scope="row">${e}</th>
                    <td class="value inactive">${h("widget.inactive")}</td>
                </tr>
            ` : f`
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
    return h("widget.withheld_wait", { seconds: String(e) });
  }
  _classOf(e) {
    return e === void 0 ? "missing" : "";
  }
};
X.properties = {
  ...N.properties,
  thermostatId: { attribute: !1, type: String }
}, X.styles = st`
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
let fe = X;
const $t = `${H}-widget`, vt = `${H}-config-card`;
function bt(s, e) {
  customElements.get(s) === void 0 && customElements.define(s, e);
}
bt($t, fe);
bt(vt, ue);
Jt();
Dt({
  id: H,
  translations: W,
  contributions: {
    thermostat_widget: [
      {
        id: `${H}.widget.overview`,
        component: $t,
        size: { columns: 1 },
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => Ze(s, e)
      }
    ],
    thermostat_config: [
      {
        id: `${H}.config.auto_fan`,
        component: vt,
        title: "contribution.card.title",
        icon: "mdi:fan-auto",
        group: Ft.features,
        // The card owns its cycle: the dashboard cannot write our fields,
        // so it must draw no save bar of its own.
        save_actions: "component",
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: e }) => Ze(s, e)
      }
    ]
  }
});
