class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { scale: 1, view: 'short', open: {}, done: {} };
  }
  extra() { return {}; }
  frac(n) {
    const F = [[0, ''], [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
    let w = Math.floor(n + 1e-6), r = n - w, b = F[0];
    for (const f of F) if (Math.abs(f[0] - r) < Math.abs(b[0] - r)) b = f;
    if (b[0] === 1) w += 1;
    return w === 0 ? (b[1] || '0') : w + b[1];
  }
  recipe() {
    // u: [singular, plural]; per: grams/ml for one unit
    return {
      parts: [
        { id: 'batter', name: 'לבלילה', items: [
          { id: 'flour', name: 'קמח לבן', short: 'קמח', q: 2, u: ['כוס', 'כוסות'], per: 140, m: 'גרם' },
          { id: 'sugar', name: 'סוכר', q: 1, u: ['כוס', 'כוסות'], per: 200, m: 'גרם' },
          { id: 'eggs', name: 'ביצים', q: 3, whole: true },
          { id: 'oil', name: 'שמן', q: 0.5, u: ['כוס', 'כוסות'], per: 240, m: 'מ״ל' },
          { id: 'water', name: 'מים', q: 0.5, u: ['כוס', 'כוסות'], per: 240, m: 'מ״ל' },
          { id: 'juice', name: 'מיץ לימון', q: 0.25, u: ['כוס', 'כוסות'], per: 240, m: 'מ״ל' },
          { id: 'zest', name: 'לימונים, רק הגרידה', short: 'לימונים', q: 2, whole: true },
          { id: 'powder', name: 'אבקת אפייה', q: 2, u: ['כפית', 'כפיות'], per: 5, m: 'גרם' }
        ] },
        { id: 'glaze', name: 'לציפוי', items: [
          { id: 'icing', name: 'אבקת סוכר', q: 1, u: ['כוס', 'כוסות'], per: 120, m: 'גרם' },
          { id: 'gjuice', name: 'מיץ לימון', q: 2, u: ['כף', 'כפות'], per: 15, m: 'מ״ל' }
        ] }
      ],
      // {id} = amount + unit + name; [id] = amount + unit only
      steps: [
        { id: 's1', verb: 'מחממים', time: 'מראש', short: 'תנור ל-170°. לרפד תבנית בנייר אפייה.', long: 'מחממים תנור ל-170 מעלות ומרפדים את התבנית בנייר אפייה, עם שוליים גבוהים שיעזרו לשלוף את העוגה.', sign: 'התנור הגיע לחום לפני שהבלילה מוכנה.' },
        { id: 's2', verb: 'טורפים', time: '2 דק׳', short: '{eggs} + {sugar}, עד בהיר.', long: 'טורפים {eggs} עם {sugar} במטרפה ידנית, כשתי דקות.', sign: 'התערובת בהירה וקצת מוקצפת.' },
        { id: 's3', verb: 'מוסיפים', time: 'דקה', short: '{oil}, {water}, {juice} וגרידה מ-[zest] לימונים.', long: 'מוסיפים {oil}, {water}, {juice} וגרידה מ-[zest] לימונים. מגרדים רק את החלק הצהוב, כי הלבן מר.', sign: 'הנוזל אחיד ולא רואים פסי שמן.' },
        { id: 's4', verb: 'מקפלים', time: 'דקה', short: '{flour} + {powder}. לא לערבב יותר מדי.', long: 'מנפים פנימה {flour} עם {powder} ומקפלים בלקקן רק עד שהקמח נעלם. ערבוב יתר עושה עוגה דחוסה.', sign: 'אין קמח יבש. גושים קטנים זה בסדר.' },
        { id: 's5', verb: 'אופים', time: 'BAKE', short: '170°, BAKE, עד שקיסם יוצא יבש.', long: 'יוצקים לתבנית ואופים ב-170 מעלות, BAKE. לא פותחים את התנור בחצי השעה הראשונה.', sign: 'קיסם במרכז יוצא יבש והחלק העליון זהוב.' },
        { id: 's6', verb: 'מצפים', time: '5 דק׳', short: '{icing} + {gjuice}. לצקת על עוגה פושרת.', long: 'מערבבים {icing} עם {gjuice} לציפוי סמיך ויוצקים מעל העוגה כשהיא פושרת, לא חמה.', sign: 'הציפוי נוזל לאט מהכף.' }
      ]
    };
  }
  bake(s) {
    if (s <= 0.75) return { time: '30–35 דק׳', pan: 'תבנית אינגליש קייק קטנה, 20 ס״מ', note: 'כמות קטנה נאפית מהר יותר. בודקים אחרי 30 דקות.' };
    if (s === 1) return { time: '45–50 דק׳', pan: 'תבנית אינגליש קייק, 30 ס״מ', note: '' };
    if (s < 2) return { time: '40–50 דק׳', pan: 'תבנית עגולה, 24 ס״מ', note: 'הכמות גדולה מדי לתבנית הרגילה. עוברים לתבנית עגולה ובודקים אחרי 40 דקות.' };
    const n = Math.round(s);
    return { time: '45–50 דק׳', pan: n + ' תבניות אינגליש קייק, 30 ס״מ', note: 'מחלקים ל-' + n + ' תבניות. זמן האפייה לא מוכפל.' };
  }
  renderVals() {
    const { scale, view, open, done } = this.state, R = this.recipe(), B = this.bake(scale), by = {};
    const parts = R.parts.map(p => ({ ...p, items: p.items.map(i => {
      const raw = i.q * scale, n = i.whole ? Math.max(1, Math.round(raw)) : raw;
      const amount = i.whole ? String(n) : this.frac(raw);
      const unit = i.u ? (raw > 1.06 ? i.u[1] : i.u[0]) : '';
      const metric = i.per ? Math.round(raw * i.per / 5) * 5 + ' ' + i.m : '';
      const rounded = !!i.whole && Math.abs(raw - n) > 0.01;
      const name = i.id === 'eggs' && n === 1 ? 'ביצה' : i.id === 'zest' && n === 1 ? 'לימון, רק הגרידה' : i.name;
      const v = { ...i, raw, amount, unit, metric, name, rounded, roundNote: rounded ? 'עיגלנו מ-' + this.frac(raw) : '',
        base: i.q, fill: Math.min(1, raw % 1 || 1), checked: !!done[i.id],
        toggle: () => this.setState(s => ({ done: { ...s.done, [i.id]: !s.done[i.id] } })) };
      by[i.id] = { full: [amount, unit, n === 1 && i.whole ? name.split(',')[0] : (i.short || i.name)].filter(Boolean).join(' '), amt: [amount, unit].filter(Boolean).join(' ') };
      return v;
    }) }));
    // text -> segments so that amounts can be styled: {t: text, q: true when it is a live amount}
    const seg = t => t.replace(/BAKE/g, B.time).replace('מ-[zest] לימונים', by.zest.amt === '1' ? 'מלימון {one}' : 'מ-[zest] לימונים')
      .split(/(\{\w+\}|\[\w+\])/).filter(Boolean).map(x => {
        const m = x.match(/^[{[](\w+)[}\]]$/);
        if (!m) return { t: x, q: false, plain: true };
        if (m[1] === 'one') return { t: 'אחד', q: true, plain: false };
        return { t: x[0] === '{' ? by[m[1]].full : by[m[1]].amt, q: true, plain: false };
      });
    const steps = R.steps.map((s, i) => ({ ...s, n: i + 1, time: s.time === 'BAKE' ? B.time : s.time,
      shortSeg: seg(s.short), longSeg: seg(s.long), isOpen: view === 'full' || !!open[s.id], isClosed: !(view === 'full' || !!open[s.id]),
      toggle: () => this.setState(x => ({ open: { ...x.open, [s.id]: !x.open[s.id] } })) }));
    const set = v => this.setState({ scale: Math.min(4, Math.max(0.5, v)) });
    const vals = {
      parts, steps, scale, scaleLabel: this.frac(scale), servings: Math.max(1, Math.round(10 * scale)),
      pan: B.pan, bakeTime: B.time, bakeNote: B.note, hasNote: !!B.note,
      scales: [0.5, 1, 1.25, 1.5, 2, 3].map(v => ({ v, label: this.frac(v), on: v === scale, off: v !== scale, pick: () => set(v) })),
      more: () => set(scale + 0.25), less: () => set(scale - 0.25), reset: () => set(1),
      views: [['items', 'מצרכים'], ['short', 'קצר'], ['full', 'מפורט']].map(([id, label]) => ({ id, label, on: id === view, off: id !== view, pick: () => this.setState({ view: id, open: {} }) })),
      isItems: view === 'items', isShort: view === 'short', isFull: view === 'full', showSteps: view !== 'items'
    };
    return { ...vals, ...this.extra(vals) };
  }
  /*EXTRA*/
}
