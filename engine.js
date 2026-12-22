/* ============================================================
 * 译技 SkillText · 模板化翻译引擎
 * 思路：触发条件 → 分事件抽取（槽位/术语/语序）→ 中文句式重组
 * 仅使用规则与词表，不依赖任何后端或第三方库。
 * ============================================================ */

const SkillEngine = (function () {
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const keysRe = (obj) => Object.keys(obj).sort((a, b) => b.length - a.length).map(escRe).join("|");
  const DMG_RE = keysRe(LEX.damageTypes);
  const SCALE_RE = keysRe(LEX.scalingStats);
  const STAT_RE = keysRe(LEX.stats);

  const STATUS_VERB_RE = "stun(?:s|ned|ning)?|slow(?:s|ed|ing)?|root(?:s|ed|ing)?|immobiliz(?:e|es|ed|ing)|entangl(?:e|es|ed|ing)|silenc(?:e|es|ed|ing)|disarm(?:s|ed)?|blind(?:s|ed)?|fear(?:s|ed)?|charm(?:s|ed)?|taunt(?:s|ed)?|sleep(?:s)?|freez(?:e|es|ing)|froze(?:n)?|petrif(?:y|ies|ied|ying)";
  const DUR_RE = "(\\d+(?:\\.\\d+)?)\\s*(seconds?|secs?|s(?![a-z])|minutes?|mins?|turns?)\\b";
  const DIST_RE = "(\\d+(?:\\.\\d+)?)\\s*(meters?|metres?|m(?![a-z])|yards?|yds?|units?|feet|ft)\\b";
  const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5, "6th": 6, "7th": 7, "8th": 8, "9th": 9, "10th": 10 };

  function unitZh(raw) {
    const u = raw.toLowerCase();
    if (u.startsWith("second") || u === "secs" || u === "sec" || u === "s") return "秒";
    if (u.startsWith("min")) return "分钟";
    if (u.startsWith("turn")) return "回合";
    return u;
  }
  function distZh(raw) {
    const u = raw.toLowerCase();
    if (u.startsWith("meter") || u.startsWith("metre") || u === "m") return "米";
    if (u.startsWith("yard") || u.startsWith("yd")) return "码";
    if (u.startsWith("unit")) return "单位";
    if (u === "feet" || u === "ft") return "英尺";
    return u;
  }
  function formatAmount(raw) {
    const m = raw.match(/^(\d+(?:\.\d+)?)\s*\(\s*\+\s*(\d+(?:\.\d+)?)(?:\s+per\s+(?:level|rank))?\s*\)$/i);
    if (m) return `${m[1]}（+${m[2]}/级）`;
    return raw.replace(/\s+/g, "");
  }
  function pronounNote(kind) {
    return kind === "pronoun" ? "代词处理：it / them → 其（技能文本不译“它 / 他们”）" : null;
  }

  /* ---------- 目标与范围解析 ---------- */
  const TARGET_CORES = [
    [/^(?:the )?lowest health ally\b/i, "生命值最低的友方目标", "ally"],
    [/^the ally with the lowest health\b/i, "生命值最低的友方目标", "ally"],
    [/^(?:the )?lowest health enemy\b/i, "生命值最低的敌人", "enemy"],
    [/^the enemy with the lowest health\b/i, "生命值最低的敌人", "enemy"],
    [/^(?:the )?target ally\b/i, "目标友方", "ally"],
    [/^(?:the )?target enemy\b/i, "目标敌人", "enemy"],
    [/^all nearby enemies\b/i, "附近的敌人", "enemies"],
    [/^nearby enemies\b/i, "附近的敌人", "enemies"],
    [/^all enemies\b/i, "所有敌人", "enemies"],
    [/^all friendly units?\b/i, "所有友方", "ally"],
    [/^all allies\b/i, "所有友方", "ally"],
    [/^a random enemy\b/i, "随机一名敌人", "enemy"],
    [/^a single enemy\b/i, "单个敌人", "enemy"],
    [/^the nearest enemy\b/i, "最近的敌人", "enemy"],
    [/^an enemy\b/i, "一名敌人", "enemy"],
    [/^enemies\b/i, "敌人", "enemies"],
    [/^a random ally\b/i, "随机一名友方", "ally"],
    [/^an ally\b/i, "一名友方", "ally"],
    [/^allies\b/i, "友方", "ally"],
    [/^(?:the )?target\b/i, "目标", "target"],
    [/^the caster\b/i, "施法者", "self"],
    [/^yourself\b/i, "自身", "self"],
    [/^you\b/i, "你", "self"],
    [/^(?:it|them|him|her)\b/i, "其", "pronoun"]
  ];

  function parseTargetPhrase(input) {
    let s = input;
    let core = null;
    for (const [re, zh, kind] of TARGET_CORES) {
      const m = s.match(re);
      if (m) { core = { zh, kind, raw: m[0] }; s = s.slice(m[0].length); break; }
    }
    if (!core) return null;
    let prefix = "";
    let guard = 0;
    while (guard++ < 3) {
      let m;
      if ((m = s.match(new RegExp("^\\s+(?:within|in)\\s+" + DIST_RE + "(?:\\s+of\\s+(you|the target|the caster))?", "i")))) {
        prefix += (m[3] && m[3].toLowerCase() === "the target" ? "目标" : "") + m[1] + distZh(m[2]) + "内的";
        s = s.slice(m[0].length); continue;
      }
      if ((m = s.match(/^\s+in a cone in front of you\b/i))) { prefix += "前方锥形区域内的"; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^\s+in a cone\b/i))) { prefix += "锥形区域内的"; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^\s+in a line\b/i))) { prefix += "直线上的"; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^\s+in a circle around you\b/i))) { prefix += "你周围圆形区域内的"; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^\s+around you\b/i))) { prefix += "你周围的"; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^\s+in front of you\b/i))) { prefix += "前方的"; s = s.slice(m[0].length); continue; }
      break;
    }
    return { zh: prefix + core.zh, kind: core.kind, raw: input.slice(0, input.length - s.length), rest: s, hasRange: !!prefix };
  }

  function matchOptionalToTarget(str) {
    const m = str.match(/^\s+to\s+/i);
    if (!m) return null;
    const t = parseTargetPhrase(str.slice(m[0].length));
    if (!t) return null;
    return t;
  }

  /* ---------- 触发条件 ---------- */
  function matchTrigger(input) {
    let m;
    if ((m = input.match(/^attacks?\s+have\s+a\s+(\d+(?:\.\d+)?)%\s+chance\s+to\s+/i))) {
      return { zh: `攻击有${m[1]}%的几率`, joiner: "", rest: input.slice(m[0].length), slot: { k: "触发", v: `攻击有${m[1]}%的几率` }, note: `触发条件：attacks have a ${m[1]}% chance to → 攻击有${m[1]}%的几率，提到句首` };
    }
    if ((m = input.match(new RegExp("^every\\s+(?:" + DUR_RE + ")\\s*,?\\s*", "i")))) {
      const zh = `每${m[1]}${unitZh(m[2])}`;
      return { zh, joiner: "", rest: input.slice(m[0].length), slot: { k: "触发", v: zh }, note: `触发条件：every ${m[1]} ${m[2]} → ${zh}，提到句首` };
    }
    if ((m = input.match(/^every\s+(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th))\s+attack\b\s*,?\s*/i))) {
      const key = m[1].toLowerCase();
      const n = ORDINALS[key] || parseInt(key, 10);
      const zh = `每第${n}次攻击`;
      return { zh, joiner: "", rest: input.slice(m[0].length), slot: { k: "触发", v: zh }, note: `触发条件：every ${m[1]} attack → 每第${n}次攻击，提到句首` };
    }
    if ((m = input.match(/^every\s+(\d+)\s+attacks?\b\s*,?\s*/i))) {
      const zh = `每${m[1]}次攻击`;
      return { zh, joiner: "", rest: input.slice(m[0].length), slot: { k: "触发", v: zh }, note: `触发条件：every ${m[1]} attacks → ${zh}，提到句首` };
    }
    if ((m = input.match(/^on[- ]hit\b\s*,?\s*/i))) {
      return { zh: "命中时", joiner: "，", rest: input.slice(m[0].length), slot: { k: "触发", v: "命中时" }, note: "触发条件：on hit → 命中时（前置，后加逗号）" };
    }
    const whenMap = [[/^when you kill an enemy\b\s*,?\s*/i, "击杀敌人时"], [/^when you take damage\b\s*,?\s*/i, "受到伤害时"], [/^when you cast a spell\b\s*,?\s*/i, "施放技能时"]];
    for (const [re, zh] of whenMap) {
      if ((m = input.match(re))) return { zh, joiner: "，", rest: input.slice(m[0].length), slot: { k: "触发", v: zh }, note: `触发条件：when … → ${zh}（前置）` };
    }
    return null;
  }

  /* ---------- 各事件匹配器 ---------- */

  // 持续伤害：Burns the target for 30 damage per second over 3 seconds.
  function matchDot(rest) {
    const vm = rest.match(/^(burns?|burning|burned|poisons?|poisoning|poisoned)\s+/i);
    if (!vm) return null;
    const statusZh = vm[1].toLowerCase().startsWith("burn") ? "灼烧" : "中毒";
    let s = rest.slice(vm[0].length);
    const t = parseTargetPhrase(s);
    if (!t) return null;
    s = t.rest;
    const re = new RegExp("^\\s+for\\s+(\\d+(?:\\.\\d+)?)\\s*(?:(?:" + DMG_RE + ")\\s+)?damage per second(?:\\s+over\\s+" + DUR_RE + ")?", "i");
    const m = s.match(re);
    if (!m) return null;
    s = s.slice(m[0].length);
    const amount = m[1];
    const dur = m[2] ? m[2] + unitZh(m[3]) : null;
    const zh = `使${t.zh}${statusZh}` + (dur ? `，在${dur}内每秒受到${amount}点伤害` : `，每秒受到${amount}点伤害`);
    const notes = [`持续伤害：burn → 灼烧，poison → 中毒`, `语序：damage per second${dur ? " + over " + dur : ""} → “${dur ? "在" + dur + "内" : ""}每秒受到${amount}点伤害”`];
    const pn = pronounNote(t.kind); if (pn) notes.push(pn);
    return { zh, rest: s, notes, templates: ["T08"], slots: [{ k: "效果", v: statusZh }, { k: "每跳伤害", v: `${amount}点` }, { k: "目标", v: t.zh }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
  }

  // 治疗与恢复：Heals ... for ... health over ... / Restores ... health to ...
  function matchHeal(rest) {
    const vm = rest.match(/^(heals?|healing|healed|restores?|restored|restoring)\s+/i);
    if (!vm) return null;
    const isHeal = vm[1].toLowerCase().startsWith("heal");
    let s = rest.slice(vm[0].length);
    let target = null, amount = null, resZh = "生命值";
    if (isHeal) {
      if (!/^for\s+/i.test(s)) {
        const t = parseTargetPhrase(s);
        if (t) { target = t; s = t.rest; }
      }
      const fm = s.match(/^\s*for\s+(\d+(?:\.\d+)?)\s*(health|hp|mana|energy)?\b/i);
      if (!fm) return null;
      amount = fm[1];
      if (fm[2]) resZh = LEX.resources[fm[2].toLowerCase()];
      s = s.slice(fm[0].length);
    } else {
      const am = s.match(/^(\d+(?:\.\d+)?)\s*(health|hp|mana|energy)?\b/i);
      if (!am) return null;
      amount = am[1];
      if (am[2]) resZh = LEX.resources[am[2].toLowerCase()];
      s = s.slice(am[0].length);
      if (/^\s+to\s+/i.test(s)) {
        const t = parseTargetPhrase(s.replace(/^\s+to\s+/i, ""));
        if (t) { target = t; s = t.rest; }
      }
    }
    let over = null;
    const om = s.match(new RegExp("^\\s+over\\s+" + DUR_RE, "i"));
    if (om) { over = om[1] + unitZh(om[2]); s = s.slice(om[0].length); }
    let zh = over ? `在${over}内` : "";
    zh += target ? `为${target.zh}` : "";
    zh += `恢复${amount}点${resZh}`;
    const notes = [`治疗动词：${isHeal ? "heal" : "restore"} → 恢复；数值后补量词“点”与资源名（${resZh}）`];
    if (over) notes.push(`语序：over ${over} → “在${over}内”提到句首`);
    if (target && target.hasRange) notes.push("范围 / 形状短语前置到目标之前");
    const pn = pronounNote(target && target.kind); if (pn) notes.push(pn);
    return { zh, rest: s, notes, templates: ["T04"], slots: [{ k: "数值", v: `${amount}点` }, { k: "资源", v: resZh }, { k: "目标", v: target ? target.zh : "未指明" }, over ? { k: "时长", v: over } : null].filter(Boolean) };
  }

  // 护盾：Grants (target) a shield that absorbs X damage for Y seconds.
  function matchShield(rest) {
    const vm = rest.match(/^grants?\s+/i);
    if (!vm) return null;
    let s = rest.slice(vm[0].length);
    let target = null;
    if (!/^a shield\b/i.test(s)) {
      const t = parseTargetPhrase(s);
      if (!t) return null;
      target = t; s = t.rest;
    }
    const sm = s.match(/^\s*a shield\b/i);
    if (!sm) return null;
    s = s.slice(sm[0].length);
    const am = s.match(/^\s+(?:that\s+)?absorbs?\s+(\d+(?:\.\d+)?)\s+damage\b/i);
    if (!am) return null;
    const amount = am[1];
    s = s.slice(am[0].length);
    let dur = null;
    const dm = s.match(new RegExp("^\\s+for\\s+" + DUR_RE, "i"));
    if (dm) { dur = dm[1] + unitZh(dm[2]); s = s.slice(dm[0].length); }
    let zh = target ? `为${target.zh}提供一个可吸收${amount}点伤害的护盾` : `获得一个可吸收${amount}点伤害的护盾`;
    if (dur) zh += `，持续${dur}`;
    const notes = [
      target ? "目标处理：grants + 目标 + a shield → “为……提供一个……的护盾”" : "主语处理：没有明确目标时，以“获得”开头，避免硬译“授予一个护盾”",
      `terms：absorb ${amount} damage → 可吸收${amount}点伤害；for ${dur || "…"} → 持续${dur || "…"}`
    ];
    return { zh, rest: s, notes, templates: ["T05"], slots: [{ k: "护盾吸收", v: `${amount}点伤害` }, { k: "目标", v: target ? target.zh : "自身" }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
  }

  // 冷却缩减：Reduces the cooldown of all abilities by 2 seconds.
  function matchCooldown(rest) {
    const re = new RegExp("^(reduces?|lowers?|decreases?|shortens?)\\s+the\\s+cooldown\\s+of\\s+(all abilities|all skills|all spells|your abilities|your skills|your spells|the target's abilities|its abilities)\\s+by\\s+(\\d+(?:\\.\\d+)?)\\s*(seconds?|secs?|s(?![a-z]))\\b(?:\\s+for\\s+" + DUR_RE + ")?", "i");
    const m = rest.match(re);
    if (!m) return null;
    const scopeRaw = m[2].toLowerCase();
    const scopeZh = /^all /.test(scopeRaw) ? "所有技能" : /^your /.test(scopeRaw) ? "你的技能" : /^its /.test(scopeRaw) ? "其技能" : "目标的技能";
    const amount = m[3], unit = unitZh(m[4]);
    const dur = m[5] ? m[5] + unitZh(m[6]) : null;
    let zh = `使${scopeZh}的冷却时间缩短${amount}${unit}`;
    if (dur) zh += `，持续${dur}`;
    return { zh, rest: rest.slice(m[0].length), notes: [`术语：cooldown → 冷却时间；${scopeRaw} → ${scopeZh}`, `搭配：reduce … by ${amount} ${m[4]} → 缩短${amount}${unit}（不用“降低 2 秒”）`], templates: ["T07"], slots: [{ k: "对象", v: `${scopeZh}的冷却时间` }, { k: "缩减", v: `${amount}${unit}` }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
  }

  // 减速 + 属性：Slows the target's movement speed by 30% for 2 seconds.
  function matchSlowStat(rest) {
    const re = new RegExp("^slow(?:s|ed|ing)?\\s+(the target's|target's|their|its|your)\\s+(" + STAT_RE + ")\\s+by\\s+(\\d+(?:\\.\\d+)?)%(?:\\s+for\\s+" + DUR_RE + ")?", "i");
    const m = rest.match(re);
    if (!m) return null;
    const p = m[1].toLowerCase();
    const possZh = p === "the target's" || p === "target's" ? "目标的" : p === "your" ? "你的" : "其";
    const statRaw = m[2].toLowerCase();
    const statZh = LEX.stats[statRaw] || statRaw;
    const pct = m[3];
    const dur = m[4] ? m[4] + unitZh(m[5]) : null;
    let zh = `使${possZh}${statZh}降低${pct}%`;
    if (dur) zh += `，持续${dur}`;
    return { zh, rest: rest.slice(m[0].length), notes: [`语序：slow … movement speed → 使${possZh}${statZh}降低${pct}%（不是“减速移动速度”）`, dur ? `时长后置：for ${m[4]} ${m[5]} → 持续${dur}` : null].filter(Boolean), templates: ["T03"], slots: [{ k: "效果", v: `${statZh}降低${pct}%` }, { k: "对象", v: `${possZh}${statZh}` }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
  }

  // 通用控制/状态：stun / slow / root / silence / ...
  function statusBase(verb) {
    const v = verb.toLowerCase();
    if (/^stun/.test(v)) return "stun";
    if (/^slow/.test(v)) return "slow";
    if (/^root/.test(v)) return "root";
    if (/^immobiliz/.test(v)) return "immobilize";
    if (/^entangl/.test(v)) return "entangle";
    if (/^silenc/.test(v)) return "silence";
    if (/^disarm/.test(v)) return "disarm";
    if (/^blind/.test(v)) return "blind";
    if (/^fear/.test(v)) return "fear";
    if (/^charm/.test(v)) return "charm";
    if (/^taunt/.test(v)) return "taunt";
    if (/^sleep/.test(v)) return "sleep";
    if (/^freez/.test(v) || /^froze/.test(v)) return "freeze";
    if (/^petrif/.test(v)) return "petrify";
    return null;
  }

  function matchStatus(rest) {
    const vm = rest.match(new RegExp("^(" + STATUS_VERB_RE + ")\\s+", "i"));
    if (!vm) return null;
    const base = statusBase(vm[1]);
    if (!base) return null;
    const effectZh = LEX.status[base];
    let s = rest.slice(vm[0].length);
    const t = parseTargetPhrase(s);
    if (!t) return null;
    s = t.rest;
    let pct = null;
    const pm = s.match(/^\s+by\s+(\d+(?:\.\d+)?)%/i);
    if (pm) { pct = pm[1]; s = s.slice(pm[0].length); }
    let dur = null;
    const dm = s.match(new RegExp("^\\s+(?:for\\s+)?" + DUR_RE, "i"));
    if (dm) { dur = dm[1] + unitZh(dm[2]); s = s.slice(dm[0].length); }
    let zh;
    if (base === "slow") {
      zh = `使${t.zh}减速${pct ? pct + "%" : ""}${dur ? (pct ? "，持续" + dur : dur) : ""}`;
    } else {
      zh = `使${t.zh}${effectZh}${dur || ""}`;
    }
    const notes = [`控制效果：${vm[1].toLowerCase()} → ${effectZh}（术语统一）`];
    if (pct) notes.push(`幅度：by ${pct}% → 减速${pct}%`);
    if (dur) notes.push(`时长后置：${dm[1]} ${dm[2]} → ${pct ? "持续" : ""}${dur}`);
    if (t.hasRange) notes.push("范围 / 形状短语前置到目标之前：within 4 meters → 4米内");
    const pn = pronounNote(t.kind); if (pn) notes.push(pn);
    return { zh, rest: s, notes, templates: ["T03"], slots: [{ k: "效果", v: `${effectZh}${pct ? " " + pct + "%" : ""}` }, pct ? { k: "幅度", v: `${pct}%` } : null, { k: "目标", v: t.zh }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
  }

  // 属性增减：Increases / Reduces ... by ... for ...
  function matchStat(rest) {
    const vm = rest.match(/^(increases?|raises?|boosts?|reduces?|decreases?|lowers?)\s+/i);
    if (!vm) return null;
    const verbRaw = vm[1].toLowerCase();
    const verbZh = /^(increase|raise|boost)/.test(verbRaw) ? "提高" : "降低";
    let s = rest.slice(vm[0].length);
    let possZh = "", statZh = null;
    const special = s.match(/^(all\s+)?(damage taken|damage dealt)\b/i);
    if (special) {
      const k = special[2].toLowerCase();
      statZh = special[1] ? (k === "damage taken" ? "受到的所有伤害" : "造成的所有伤害") : LEX.stats[k];
      s = s.slice(special[0].length);
    } else {
      const pm = s.match(/^(the target's|target's|their|its|your|the caster's)\s+/i);
      if (pm) {
        const p = pm[1].toLowerCase();
        possZh = p === "the target's" || p === "target's" ? "目标的" : (p === "their" || p === "its") ? "其" : p === "your" ? "你的" : "施法者的";
        s = s.slice(pm[0].length);
      }
      const sm = s.match(new RegExp("^(" + STAT_RE + ")\\b", "i"));
      if (!sm) return null;
      statZh = LEX.stats[sm[1].toLowerCase()];
      s = s.slice(sm[0].length);
    }
    const bm = s.match(/^\s+by\s+(\d+(?:\.\d+)?)\s*(%|percent)?/i);
    if (!bm) return null;
    const amount = bm[1], isPct = !!bm[2];
    s = s.slice(bm[0].length);
    let dur = null;
    const dm = s.match(new RegExp("^\\s+for\\s+" + DUR_RE, "i"));
    if (dm) { dur = dm[1] + unitZh(dm[2]); s = s.slice(dm[0].length); }
    let zh = `使${possZh}${statZh}${verbZh}${amount}${isPct ? "%" : ""}`;
    if (dur) zh += `，持续${dur}`;
    const notes = [`属性：${statZh}${possZh ? "（" + possZh.replace("的", "") + "）" : ""}；${verbRaw} → ${verbZh}${amount}${isPct ? "%" : ""}`];
    if (dur) notes.push(`时长后置：for ${dm[1]} ${dm[2]} → 持续${dur}`);
    return { zh, rest: s, notes, templates: ["T06"], slots: [{ k: "属性", v: `${possZh}${statZh}` }, { k: "变化", v: `${verbZh}${amount}${isPct ? "%" : ""}` }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
  }

  // 位移：Teleports / Blinks / Dashes forward / Leaps
  function matchMovement(rest) {
    let m;
    if ((m = rest.match(/^(teleports?|blinks?)\s+(?:to\s+)?(?:the\s+)?(target location|target area|target position)\b/i))) {
      const isBlink = m[1].toLowerCase().startsWith("blink");
      const place = m[2].toLowerCase().includes("area") ? "目标区域" : "目标位置";
      const zh = `${isBlink ? "闪烁至" : "传送到"}${place}`;
      return { zh, rest: rest.slice(m[0].length), notes: [`位移：${m[1].toLowerCase()} → ${isBlink ? "闪烁" : "传送"}；${m[2]} → ${place}`], templates: ["T09"], slots: [{ k: "动作", v: isBlink ? "闪烁" : "传送" }, { k: "目的地", v: place }] };
    }
    if ((m = rest.match(/^dashes?\s+forward\b/i))) {
      return { zh: "向前突进", rest: rest.slice(m[0].length), notes: ["位移：dash forward → 向前突进"], templates: ["T09"], slots: [{ k: "动作", v: "向前突进" }] };
    }
    if ((m = rest.match(/^dashes?\s+to\s+(?:the\s+)?(target location|target area|target enemy|the target)\b/i))) {
      const place = /location/i.test(m[1]) ? "目标位置" : /area/i.test(m[1]) ? "目标区域" : /enemy/i.test(m[1]) ? "目标敌人" : "目标";
      return { zh: `突进至${place}${/enemy|目标$/.test(m[1]) ? "处" : ""}`, rest: rest.slice(m[0].length), notes: [`位移：dash to ${m[1]} → 突进至${place}`], templates: ["T09"], slots: [{ k: "动作", v: "突进" }, { k: "目的地", v: place }] };
    }
    if ((m = rest.match(/^leaps?\s+(?:to\s+)?(?:the\s+)?(target location|target area)\b/i))) {
      const place = m[1].toLowerCase().includes("area") ? "目标区域" : "目标位置";
      return { zh: `跃向${place}`, rest: rest.slice(m[0].length), notes: [`位移：leap → 跃向；${m[1]} → ${place}`], templates: ["T09"], slots: [{ k: "动作", v: "跃向" }, { k: "目的地", v: place }] };
    }
    return null;
  }

  // 击退 / 击飞：Knocks the target back 3 meters ...
  function matchKnock(rest) {
    const vm = rest.match(/^knocks?\s+/i);
    if (!vm) return null;
    let s = rest.slice(vm[0].length);
    const t = parseTargetPhrase(s);
    if (!t) return null;
    s = t.rest;
    const bm = s.match(new RegExp("^\\s+back(?:\\s+" + DIST_RE + ")?", "i"));
    if (bm) {
      const dist = bm[1] ? bm[1] + distZh(bm[2]) : "";
      s = s.slice(bm[0].length);
      return { zh: `将${t.zh}击退${dist}`, rest: s, notes: [`控制：knock back → 将……击退${dist ? "＋距离" : ""}`, ...(pronounNote(t.kind) ? [pronounNote(t.kind)] : [])], templates: ["T10"], slots: [{ k: "效果", v: "击退" }, { k: "目标", v: t.zh }, dist ? { k: "距离", v: dist } : null].filter(Boolean) };
    }
    const um = s.match(new RegExp("^\\s+(?:up|into the air)(?:\\s+for\\s+" + DUR_RE + ")?", "i"));
    if (um) {
      const dur = um[1] ? um[1] + unitZh(um[2]) : "";
      s = s.slice(um[0].length);
      return { zh: `将${t.zh}击飞${dur}`, rest: s, notes: ["控制：knock up / knock into the air → 将……击飞"], templates: ["T10"], slots: [{ k: "效果", v: "击飞" }, { k: "目标", v: t.zh }, dur ? { k: "时长", v: dur } : null].filter(Boolean) };
    }
    return null;
  }

  // 百分比伤害：Deals 120% attack damage as physical damage to the target.
  function matchDamageScaling(rest) {
    const re = new RegExp("^deal(?:s|ing)?\\s+(?:an?\\s+)?(?:(?:bonus|additional)\\s+)?(\\d+(?:\\.\\d+)?)%\\s*(?:of\\s+)?(?:(your|the target's|target's)\\s+)?(" + SCALE_RE + ")\\b(?:\\s+as\\s+(?:(?:" + DMG_RE + ")\\s+)?damage)?", "i");
    const m = rest.match(re);
    if (!m) return null;
    let s = rest.slice(m[0].length);
    const pct = m[1];
    const possRaw = (m[2] || "").toLowerCase();
    const statRaw = m[3].toLowerCase();
    const typeMatch = m[0].match(new RegExp("\\s+as\\s+(?:" + DMG_RE + ")\\s+damage\\b", "i"));
    let typeRaw = "";
    if (typeMatch) {
      const g = m[0].match(new RegExp("\\s+as\\s+(" + DMG_RE + ")\\s+damage\\b", "i"));
      if (g) typeRaw = g[1].toLowerCase();
    }
    const typeZh = typeRaw ? LEX.damageTypes[typeRaw] : "";
    let target = null;
    if (/^\s+to\s+/i.test(s)) {
      const t = parseTargetPhrase(s.replace(/^\s+to\s+/i, ""));
      if (t) { target = t; s = t.rest; }
    }
    const statZh = (possRaw.includes("target") ? "目标" : "") + LEX.scalingStats[statRaw];
    const dmgText = `相当于${statZh}${pct}%的${typeZh}伤害`;
    const zh = (target ? `对${target.zh}造成` : "造成") + dmgText;
    const notes = [`核心转换：${pct}% ${statRaw} → 相当于${statZh}${pct}%（不译“${pct}% ${LEX.scalingStats[statRaw]}伤害”）`];
    if (typeZh) notes.push(`伤害类型：${typeRaw} damage → ${typeZh}伤害`);
    if (target) notes.push(`语序：Deals … to ${target.raw} → “对${target.zh}造成……”`);
    const pn = pronounNote(target && target.kind); if (pn) notes.push(pn);
    return { zh, rest: s, notes, templates: ["T02"], slots: [{ k: "比例", v: `${pct}%` }, { k: "基准", v: statZh }, { k: "类型", v: typeZh ? typeZh + "伤害" : "未指明" }, { k: "目标", v: target ? target.zh : "未指明" }] };
  }

  // 固定伤害：Deals 150 magic damage to the target ...
  function matchDamageFlat(rest) {
    const re = new RegExp("^deal(?:s|ing)?\\s+(?:an?\\s+)?(?:(bonus|additional)\\s+)?(\\d+(?:\\.\\d+)?(?:\\s*\\(\\s*\\+\\s*\\d+(?:\\.\\d+)?(?:\\s+per\\s+(?:level|rank))?\\s*\\))?)\\s*(?:(bonus|additional)\\s+)?(?:(?:" + DMG_RE + ")\\s+)?damage\\b", "i");
    const m = rest.match(re);
    if (!m) return null;
    let s = rest.slice(m[0].length);
    const bonus = !!(m[1] || m[3]);
    const amountRaw = m[2];
    let typeRaw = "";
    const inner = m[0].match(new RegExp("\\s(" + DMG_RE + ")\\s+damage\\b", "i"));
    if (inner) typeRaw = inner[1].toLowerCase();
    const typeZh = typeRaw ? LEX.damageTypes[typeRaw] : "";
    const amount = formatAmount(amountRaw);
    let target = null;
    if (/^\s+to\s+/i.test(s)) {
      const t = parseTargetPhrase(s.replace(/^\s+to\s+/i, ""));
      if (t) { target = t; s = t.rest; }
    }
    const dmgText = `${amount}点${bonus ? "额外" : ""}${typeZh}伤害`;
    const zh = (target ? `对${target.zh}造成` : "造成") + dmgText;
    const notes = [`语序：Deals … damage to … → “对……造成……”（结果前置改对象前置）`, `数值格式：${amountRaw.trim()} → ${amount}点（damage 前补“点”）`];
    if (bonus) notes.push(`bonus / additional → 额外（不译“奖金伤害”）`);
    if (typeZh) notes.push(`伤害类型：${typeRaw} → ${typeZh}伤害`);
    if (target) {
      if (target.hasRange) notes.push(`范围前置：${target.raw.replace(target.zh, "").trim() || "范围短语"} → 置于目标前`);
      const pn = pronounNote(target.kind); if (pn) notes.push(pn);
    }
    return { zh, rest: s, notes, templates: ["T01"], slots: [{ k: "数值", v: `${amount}点${bonus ? "（额外）" : ""}` }, { k: "类型", v: typeZh ? typeZh + "伤害" : "未指明" }, { k: "目标", v: target ? target.zh : "未指明" }] };
  }

  function tryEvents(rest) {
    const fns = [matchDot, matchHeal, matchShield, matchCooldown, matchSlowStat, matchStat, matchMovement, matchKnock, matchDamageScaling, matchDamageFlat, matchStatus];
    for (const fn of fns) {
      const r = fn(rest);
      if (r) return r;
    }
    return null;
  }

  function consumeConnector(rest) {
    const m = rest.match(/^\s*(?:,\s*(?:and|then)\s+|,\s*|and\s+|then\s+)/i);
    if (!m) return null;
    return { raw: m[0], rest: rest.slice(m[0].length) };
  }

  /* ---------- 参数行：Cooldown: 12 seconds. Mana Cost: 60. ---------- */
  function formatMetaValue(v) {
    let t = v.trim().replace(/\.$/, "").replace(/\s+/g, " ");
    t = t.replace(/(\d+(?:\.\d+)?)\s*(seconds?|secs?|s(?![a-z])|minutes?|mins?|meters?|metres?|yards?|units?|mana|energy|health|turns?)\b/gi, (all, num, unit) => {
      const u = unit.toLowerCase();
      const zh = u.startsWith("second") || u === "secs" || u === "sec" || u === "s" ? "秒" : u.startsWith("min") ? "分钟" : u.startsWith("meter") || u.startsWith("metre") ? "米" : u.startsWith("yard") ? "码" : u.startsWith("unit") ? "单位" : u === "mana" ? "法力" : u === "energy" ? "能量" : u === "health" ? "生命值" : "回合";
      return num + zh;
    });
    return t;
  }

  function matchMetaLine(line) {
    if (!/^[A-Za-z][A-Za-z ]*:\s*/.test(line)) return null;
    const cleaned = line.replace(/[.\s]+$/, "");
    const pieces = cleaned.split(/\.\s+(?=[A-Za-z][A-Za-z ]*\s*:)|\s*;\s*(?=[A-Za-z][A-Za-z ]*\s*:)/);
    const pairs = [];
    for (const piece of pieces) {
      const m = piece.match(/^([A-Za-z][A-Za-z ]*?)\s*:\s*(.+)$/);
      if (!m) return null;
      const label = m[1].trim().toLowerCase();
      if (!LEX.metaLabels[label]) return null;
      pairs.push({ zh: LEX.metaLabels[label], en: m[1].trim(), value: formatMetaValue(m[2]) });
    }
    if (!pairs.length) return null;
    const draft = pairs.map((p) => `${p.zh}：${p.value}`).join("；") + "。";
    return {
      source: line, draft, status: "ok", coverage: 100, templates: ["T12"],
      slots: pairs.map((p) => ({ k: p.en, v: p.value })),
      notes: ["参数行：按“标签：数值”直译，多项参数用分号连接", "单位本地化：seconds → 秒，units → 单位，mana → 法力"],
      warnings: []
    };
  }

  /* ---------- 主入口 ---------- */
  function translateLine(rawLine) {
    const source = String(rawLine == null ? "" : rawLine).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
    if (!source) return { source: "", draft: "", status: "empty", coverage: 0, templates: [], slots: [], notes: [], warnings: [] };

    const meta = matchMetaLine(source);
    if (meta) return meta;

    let work = source;
    let prefixZh = "";
    const pm = work.match(/^(passive|active|channel|toggle|aura)\s*:\s*/i);
    if (pm) {
      prefixZh = { passive: "被动", active: "主动", channel: "引导", toggle: "开关", aura: "光环" }[pm[1].toLowerCase()] + "：";
      work = work.slice(pm[0].length);
    }
    work = work.replace(/[.\s]+$/, "");
    const bodyLen = work.length;

    let trigger = null;
    const slots = [];
    const notes = [];
    let templates = [];
    const warnings = [];

    const trig = matchTrigger(work);
    if (trig) {
      trigger = trig;
      work = trig.rest;
      slots.push(trig.slot);
      notes.push(trig.note);
      templates.push("T11");
    }

    const events = [];
    let rest = work.trim();
    let guard = 0;
    while (rest && guard++ < 14) {
      if (events.length > 0) {
        const conn = consumeConnector(rest);
        if (!conn) break;
        rest = conn.rest.trim();
        if (!rest) break;
      }
      const ev = tryEvents(rest);
      if (!ev) break;
      events.push(ev);
      ev.templates.forEach((t) => { if (!templates.includes(t)) templates.push(t); });
      ev.notes.forEach((n) => { if (n && !notes.includes(n)) notes.push(n); });
      ev.slots.forEach((s) => { if (s) slots.push(s); });
      rest = ev.rest.trim();
    }

    const leftover = rest.replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
    let draft = "";
    let status = "unknown";
    let coverage = 0;

    if (events.length > 0) {
      const chineseEvents = events.map((ev, i) => (i === 0 ? ev.zh : "，并" + ev.zh)).join("");
      draft = prefixZh + (trigger ? trigger.zh + trigger.joiner : "") + chineseEvents + "。";
      if (leftover) {
        status = "partial";
        coverage = Math.max(5, Math.min(99, Math.round(100 * (1 - leftover.length / Math.max(bodyLen, 1)))));
        warnings.push(`未识别片段：“${leftover}”——草稿只覆盖了已识别部分，请人工补译或把句式改得更常规。`);
      } else {
        status = "ok";
        coverage = 100;
      }
    } else {
      warnings.push("未匹配到支持的句式模板，请人工翻译，或换一种更常见的技能描述写法。");
    }

    return {
      source, draft, status, coverage,
      templates: templates.filter((t, i, a) => a.indexOf(t) === i),
      slots, notes, warnings,
      // 调试/扩展用
      _events: events.map((e) => ({ zh: e.zh }))
    };
  }

  function translateBatch(text) {
    const lines = String(text == null ? "" : text).replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
    return lines.map((l) => translateLine(l));
  }

  function summarize(results) {
    const total = results.length;
    const ok = results.filter((r) => r.status === "ok").length;
    const partial = results.filter((r) => r.status === "partial").length;
    const unknown = results.filter((r) => r.status === "unknown").length;
    const avgCoverage = total ? Math.round(results.reduce((a, r) => a + (r.coverage || 0), 0) / total) : 0;
    return { total, ok, partial, unknown, avgCoverage };
  }

  return { translateLine, translateBatch, summarize };
})();
