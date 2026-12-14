/* Tiny runtime for Docket's template format.
   Understands: {{dotted.lookups}}, <sc-if value>, <sc-for list as>, on* handlers.
   Re-renders by patching the existing DOM so inputs, focus, pointer capture and
   CSS transitions survive every state change. */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; this.__r = null; }
    setState(p) {
      const next = typeof p === 'function' ? p(this.state) : p;
      this.state = Object.assign({}, this.state, next);
      if (this.__r) this.__r();
    }
    forceUpdate() { if (this.__r) this.__r(); }
  }
  window.DCLogic = DCLogic;

  /* ---------- template -> AST ---------- */
  const HOLE = /\{\{\s*([\w$.]+)\s*\}\}/g;
  let loopSeq = 0;

  function parts(str) {
    const out = []; let last = 0, m;
    HOLE.lastIndex = 0;
    while ((m = HOLE.exec(str))) {
      if (m.index > last) out.push(str.slice(last, m.index));
      out.push({ path: m[1] });
      last = m.index + m[0].length;
    }
    if (last < str.length) out.push(str.slice(last));
    return out;
  }

  function compile(nodes) {
    const out = [];
    nodes.forEach((n) => {
      if (n.nodeType === 3) { out.push({ k: 'text', parts: parts(n.nodeValue) }); return; }
      if (n.nodeType !== 1) return;
      const tag = n.localName;
      const kids = compile(Array.from(n.childNodes));
      if (tag === 'sc-if') {
        out.push({ k: 'if', val: parts(n.getAttribute('value') || ''), kids });
      } else if (tag === 'sc-for') {
        out.push({ k: 'for', id: ++loopSeq, list: parts(n.getAttribute('list') || ''), as: n.getAttribute('as') || 'item', kids });
      } else {
        const attrs = [];
        Array.from(n.attributes).forEach((a) => {
          if (a.name.indexOf('hint-') === 0) return;
          attrs.push({ name: a.name, parts: parts(a.value) });
        });
        out.push({ k: 'el', tag, ns: n.namespaceURI, attrs, kids });
      }
    });
    return out;
  }

  /* ---------- AST + values -> virtual nodes ---------- */
  function look(path, scope, vals) {
    const seg = path.split('.');
    let cur;
    if (Object.prototype.hasOwnProperty.call(scope, seg[0])) cur = scope[seg[0]];
    else cur = vals[seg[0]];
    for (let i = 1; i < seg.length; i++) {
      if (cur == null) return undefined;
      cur = cur[seg[i]];
    }
    return cur;
  }
  function value(ps, scope, vals) {
    if (ps.length === 1 && typeof ps[0] === 'object') return look(ps[0].path, scope, vals);
    let s = '';
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (typeof p === 'string') s += p;
      else { const v = look(p.path, scope, vals); if (v != null && v !== false) s += v; }
    }
    return s;
  }

  function build(ast, scope, vals, out, loopKey) {
    for (let i = 0; i < ast.length; i++) {
      const n = ast[i];
      if (n.k === 'text') {
        const tv = value(n.parts, scope, vals);
        out.push({ text: tv == null || tv === false ? '' : String(tv) });
      } else if (n.k === 'if') {
        if (value(n.val, scope, vals)) build(n.kids, scope, vals, out, loopKey);
      } else if (n.k === 'for') {
        const list = value(n.list, scope, vals) || [];
        for (let j = 0; j < list.length; j++) {
          const sc = Object.assign({}, scope); sc[n.as] = list[j];
          const item = list[j];
          const id = item && typeof item === 'object' && item.id !== undefined ? item.id : undefined;
          build(n.kids, sc, vals, out, id === undefined ? undefined : n.id + ':' + id);
        }
      } else {
        const attrs = {};
        for (let a = 0; a < n.attrs.length; a++) attrs[n.attrs[a].name] = value(n.attrs[a].parts, scope, vals);
        const v = { tag: n.tag, ns: n.ns, attrs, kids: [] };
        if (loopKey !== undefined) v.key = loopKey;
        build(n.kids, scope, vals, v.kids, undefined);
        out.push(v);
      }
    }
  }

  /* ---------- patching the real DOM ---------- */
  function dispatcher(e) {
    const h = this._h && this._h[e.type];
    if (h) h.call(this, e);
  }

  function setAttr(el, name, val) {
    const lower = name.toLowerCase();
    if (lower.length > 2 && lower.indexOf('on') === 0) {
      const type = lower.slice(2);
      if (!el._h) { el._h = {}; el._on = {}; }
      if (typeof val === 'function') {
        el._h[type] = val;
        if (!el._on[type]) { el._on[type] = true; el.addEventListener(type, dispatcher); }
      } else delete el._h[type];
      return;
    }
    if (!el._a) el._a = {};
    if (el._a[name] === val) {
      if (name === 'value' && el.value !== String(val == null ? '' : val)) el.value = val == null ? '' : val;
      return;
    }
    el._a[name] = val;
    if (name === 'value') { const s = val == null ? '' : String(val); if (el.value !== s) el.value = s; return; }
    if (name === 'disabled' || name === 'checked') { el[name] = !!val; return; }
    if (val === false || val == null) { el.removeAttribute(name); return; }
    el.setAttribute(name, val === true ? '' : String(val));
  }

  function create(v) {
    if (v.text !== undefined) return document.createTextNode(v.text);
    const el = v.ns && v.ns !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
    return el;
  }
  function same(dom, v) {
    if (v.text !== undefined) return dom.nodeType === 3;
    return dom.nodeType === 1 && dom.localName === v.tag;
  }

  function patchEl(el, v) {
    if (!el._a) el._a = {};
    for (const name in el._a) {
      if (!(name in v.attrs) && name.toLowerCase().indexOf('on') !== 0) { el.removeAttribute(name); delete el._a[name]; }
    }
    for (const name in v.attrs) setAttr(el, name, v.attrs[name]);
    if (el._h) {
      for (const t in el._h) {
        let present = false;
        for (const name in v.attrs) if (name.toLowerCase() === 'on' + t && typeof v.attrs[name] === 'function') present = true;
        if (!present) delete el._h[t];
      }
    }
    patchKids(el, v.kids);
  }

  function patchKids(parent, vkids) {
    const old = Array.prototype.slice.call(parent.childNodes);
    const keyed = new Map(); const plain = [];
    old.forEach((d) => { if (d._key !== undefined) keyed.set(d._key, d); else plain.push(d); });
    let pi = 0; const claimed = new Set(); const placed = [];
    for (let i = 0; i < vkids.length; i++) {
      const v = vkids[i];
      let dom = null;
      if (v.key !== undefined) { dom = keyed.get(v.key) || null; if (dom) keyed.delete(v.key); }
      else if (pi < plain.length) { dom = plain[pi++]; }
      if (dom && !same(dom, v)) dom = null;
      if (!dom) { dom = create(v); }
      else claimed.add(dom);
      dom._key = v.key;
      placed.push(dom);
      if (v.text !== undefined) { if (dom.nodeValue !== v.text) dom.nodeValue = v.text; }
      else patchEl(dom, v);
    }
    old.forEach((d) => { if (!claimed.has(d) && d.parentNode === parent) parent.removeChild(d); });
    let ref = parent.firstChild;
    for (let i = 0; i < placed.length; i++) {
      const d = placed[i];
      if (d === ref) ref = ref.nextSibling;
      else parent.insertBefore(d, ref);
    }
  }

  /* ---------- mount ---------- */
  window.DocketMount = function (Component, tpl, root) {
    const ast = compile(Array.from(tpl.content.childNodes));
    const comp = new Component({});
    let busy = false, again = false;
    function render() {
      if (busy) { again = true; return; }
      busy = true;
      try {
        do {
          again = false;
          const vals = comp.renderVals ? comp.renderVals() : {};
          const out = []; build(ast, {}, vals, out, undefined);
          patchKids(root, out);
          if (window.__afterRender) window.__afterRender(root);
        } while (again);
      } finally { busy = false; }
    }
    comp.__r = render;
    render();
    if (comp.componentDidMount) comp.componentDidMount();
    window.addEventListener('pagehide', function () { if (comp.componentWillUnmount) comp.componentWillUnmount(); });
    return comp;
  };
})();
