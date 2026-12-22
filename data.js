/* ============================================================
 * 译技 SkillText · 数据与词表
 * 游戏技能/状态描述模板化翻译助手（纯前端，可直接运行）
 * 所有例句均为本项目自拟的通用 RPG 风格文本，不取自任何具体游戏。
 * ============================================================ */

const LEX = {
  damageTypes: {
    physical: "物理", magic: "魔法", fire: "火焰", frost: "冰霜", cold: "冰霜",
    lightning: "闪电", nature: "自然", shadow: "暗影", holy: "神圣", true: "真实",
    poison: "毒素", arcane: "奥术", chaos: "混沌", necrotic: "死灵"
  },
  scalingStats: {
    "attack damage": "攻击力", "ability power": "法术强度", "max health": "最大生命值",
    "maximum health": "最大生命值", "current health": "当前生命值",
    "missing health": "已损失生命值", armor: "护甲", ad: "攻击力", ap: "法术强度",
    "movement speed": "移动速度"
  },
  status: {
    stun: "眩晕", slow: "减速", root: "定身", immobilize: "定身", entangle: "定身",
    silence: "沉默", disarm: "缴械", blind: "致盲", fear: "恐惧", charm: "魅惑",
    taunt: "嘲讽", sleep: "睡眠", freeze: "冰冻", petrify: "石化"
  },
  stats: {
    "armor": "护甲", "magic resist": "魔法抗性", "magic resistance": "魔法抗性",
    "movement speed": "移动速度", "attack speed": "攻击速度", "attack damage": "攻击力",
    "ability power": "法术强度", "max health": "最大生命值", "maximum health": "最大生命值",
    "health": "生命值", "mana": "法力值", "energy": "能量", "cooldown": "冷却时间",
    "critical strike chance": "暴击几率", "crit chance": "暴击几率",
    "damage dealt": "造成的伤害", "damage taken": "受到的伤害", "healing": "治疗效果",
    "healing received": "受到的治疗效果", "experience": "经验值", "gold": "金币"
  },
  resources: { health: "生命值", hp: "生命值", mana: "法力值", energy: "能量" },
  metaLabels: {
    cooldown: "冷却时间", "cooldown time": "冷却时间", range: "射程",
    "mana cost": "法力消耗", "energy cost": "能量消耗", cost: "消耗",
    "cast time": "施法时间", "channel time": "引导时间", duration: "持续时间",
    radius: "半径", damage: "伤害", area: "范围", "cooldown reduction": "冷却缩减"
  },
  triggerWords: {
    "every third attack": "每第3次攻击", "every 3rd attack": "每第3次攻击",
    "attacks have a": "攻击有…的几率", "on hit": "命中时", passive: "被动"
  }
};

/* 模板库：每个模板对应引擎中的一类识别规则 */
const TEMPLATES = [
  {
    id: "T01", name: "固定伤害", tag: "伤害",
    en: "Deals 150 magic damage to the target and stuns it for 2 seconds.",
    zh: "对目标造成150点魔法伤害，并使其眩晕2秒。",
    note: "英文“结果前置、对象后置”；中文改为“对＋目标＋造成＋数值/类型＋伤害”。固定伤害要加“点”，bonus/additional 译“额外”。"
  },
  {
    id: "T02", name: "百分比伤害", tag: "伤害",
    en: "Deals 120% attack damage as physical damage to the target.",
    zh: "对目标造成相当于攻击力120%的物理伤害。",
    note: "把“120% attack damage”识别为“相当于攻击力120%”，避免译成“120%攻击伤害”；attack damage/AD 统一译“攻击力”。"
  },
  {
    id: "T03", name: "控制与状态", tag: "状态",
    en: "Slows all enemies within 4 meters by 30% for 2 seconds.",
    zh: "使4米内的所有敌人减速30%，持续2秒。",
    note: "范围短语 within 4 meters 前置到目标前；it/them 译“其”；减速带幅度时用“减速30%，持续2秒”，硬控用“使其眩晕1.5秒”。"
  },
  {
    id: "T04", name: "治疗与恢复", tag: "恢复",
    en: "Heals the lowest health ally for 250 health over 3 seconds.",
    zh: "在3秒内为生命值最低的友方目标恢复250点生命值。",
    note: "“over 3 seconds”提到句首作“在3秒内”；heal/restore 统一译“恢复…点生命值/法力值/能量”。"
  },
  {
    id: "T05", name: "护盾", tag: "防御",
    en: "Grants a shield that absorbs 300 damage for 4 seconds.",
    zh: "获得一个可吸收300点伤害的护盾，持续4秒。",
    note: "无明确目标时用“获得”；有目标时用“为……提供”。absorb 译“吸收”，后接 damage 时加“点”。"
  },
  {
    id: "T06", name: "属性增减", tag: "增益/减益",
    en: "Increases the target's armor by 30% for 4 seconds.",
    zh: "使目标的护甲提高30%，持续4秒。",
    note: "increase/reduce → 提高/降低；their/its → 其，the target's → 目标的；all damage taken → 受到的所有伤害。"
  },
  {
    id: "T07", name: "冷却缩减", tag: "参数",
    en: "Reduces the cooldown of all abilities by 2 seconds.",
    zh: "使所有技能的冷却时间缩短2秒。",
    note: "cooldown 固定译“冷却时间”；reduce … by 2 seconds 译“缩短2秒”，动词用“缩短”而不是“降低”；all abilities → 所有技能。"
  },
  {
    id: "T08", name: "持续伤害", tag: "伤害",
    en: "Burns the target for 30 damage per second over 3 seconds.",
    zh: "使目标灼烧，在3秒内每秒受到30点伤害。",
    note: "damage per second → 每秒受到…点伤害；over 3 seconds 译“在3秒内”并前置；burn/poison 分别译“灼烧/中毒”。"
  },
  {
    id: "T09", name: "位移", tag: "动作",
    en: "Teleports to the target location and dashes forward.",
    zh: "传送到目标位置，并向前突进。",
    note: "teleport → 传送，blink → 闪烁，dash forward → 向前突进；target location → 目标位置。"
  },
  {
    id: "T10", name: "击退与击飞", tag: "控制",
    en: "Knocks the target back 3 meters and stuns it for 1 second.",
    zh: "将目标击退3米，并使其眩晕1秒。",
    note: "knock back + 距离 → 将…击退X米；knock up → 将…击飞；后续效果用“，并使其…”连接。"
  },
  {
    id: "T11", name: "触发与被动", tag: "句式",
    en: "Every third attack deals 60 bonus physical damage to all enemies in a cone in front of you.",
    zh: "每第3次攻击对前方锥形区域内的所有敌人造成60点额外物理伤害。",
    note: "触发条件提到句首：every third attack → 每第3次攻击；every 3 seconds → 每3秒；attacks have a 25% chance to → 攻击有25%的几率；on hit → 命中时。"
  },
  {
    id: "T12", name: "技能参数行", tag: "参数",
    en: "Cooldown: 12 seconds. Mana Cost: 60.",
    zh: "冷却时间：12秒；法力消耗：60。",
    note: "“标签：数值”的参数行按词表直译；多项参数用分号连接；单位 seconds→秒、units→单位；Cooldown/Mana Cost 等标签固定译名。"
  },
  {
    id: "T13", name: "多效果并置", tag: "句式",
    en: "Restores 200 health to the target ally and increases their movement speed by 20% for 3 seconds.",
    zh: "为目标友方恢复200点生命值，并使其移动速度提高20%，持续3秒。",
    note: "第一个效果直陈；后续并列效果统一用“，并＋动词”连接，共享主语省略；避免逐词硬译成“并且它……”的翻译腔。"
  }
];

/* 词汇表：供译者和读者查阅的固定译名 */
const GLOSSARY = [
  {
    title: "伤害类型", desc: "统一“××伤害”的表达；attack damage 不是“攻击伤害”。",
    entries: [
      { en: "physical damage", zh: "物理伤害" }, { en: "magic damage", zh: "魔法伤害" },
      { en: "fire damage", zh: "火焰伤害" }, { en: "frost / cold damage", zh: "冰霜伤害" },
      { en: "lightning damage", zh: "闪电伤害" }, { en: "nature damage", zh: "自然伤害" },
      { en: "shadow damage", zh: "暗影伤害" }, { en: "holy damage", zh: "神圣伤害" },
      { en: "true damage", zh: "真实伤害", note: "不是“真实伤害值”" },
      { en: "poison damage", zh: "毒素伤害" }, { en: "arcane damage", zh: "奥术伤害" },
      { en: "bonus / additional damage", zh: "额外伤害" }
    ]
  },
  {
    title: "控制与状态", desc: "同一效果全篇用同一个词；本工具默认采用下表译名。",
    entries: [
      { en: "stun", zh: "眩晕", note: "统一“眩晕”，不混用“击晕/昏迷”" },
      { en: "slow (by X%)", zh: "减速（X%）" }, { en: "root / immobilize / entangle", zh: "定身" },
      { en: "silence", zh: "沉默" }, { en: "disarm", zh: "缴械" },
      { en: "blind", zh: "致盲" }, { en: "fear", zh: "恐惧" },
      { en: "charm", zh: "魅惑" }, { en: "taunt", zh: "嘲讽" },
      { en: "sleep", zh: "睡眠" }, { en: "freeze", zh: "冰冻" },
      { en: "petrify", zh: "石化" }, { en: "knock up", zh: "击飞" },
      { en: "knock back", zh: "击退" }, { en: "burn", zh: "灼烧" }, { en: "poison", zh: "中毒" }
    ]
  },
  {
    title: "属性与资源", desc: "数值型描述里的高频词，注意属性名与资源名区分。",
    entries: [
      { en: "health / HP", zh: "生命值" }, { en: "mana", zh: "法力值" }, { en: "energy", zh: "能量" },
      { en: "armor", zh: "护甲" }, { en: "magic resist / MR", zh: "魔法抗性" },
      { en: "attack damage / AD", zh: "攻击力", note: "不译“攻击伤害”" },
      { en: "ability power / AP", zh: "法术强度" }, { en: "movement speed", zh: "移动速度" },
      { en: "attack speed", zh: "攻击速度" }, { en: "crit chance", zh: "暴击几率" },
      { en: "cooldown", zh: "冷却时间" }, { en: "damage dealt", zh: "造成的伤害" },
      { en: "damage taken", zh: "受到的伤害" }, { en: "healing", zh: "治疗效果" },
      { en: "max health", zh: "最大生命值", note: "the target's max health → 目标最大生命值" }
    ]
  },
  {
    title: "目标与指代", desc: "英文靠介词带出目标，中文常需前置到动词前；代词统一用“其”。",
    entries: [
      { en: "the target", zh: "目标" }, { en: "target enemy", zh: "目标敌人" },
      { en: "target ally", zh: "目标友方" }, { en: "all enemies", zh: "所有敌人" },
      { en: "nearby enemies", zh: "附近的敌人" }, { en: "all allies", zh: "所有友方" },
      { en: "the lowest health ally", zh: "生命值最低的友方目标" },
      { en: "you / yourself", zh: "你 / 自身" },
      { en: "it / them / him / her", zh: "其", note: "技能文本中不译“它/他们”，用“其”更紧凑" }
    ]
  },
  {
    title: "范围与形状", desc: "范围、形状短语在中文里统一放到目标前面。",
    entries: [
      { en: "within X meters", zh: "X米内" }, { en: "in a cone in front of you", zh: "前方锥形区域内" },
      { en: "in a cone", zh: "锥形区域内" }, { en: "in a line", zh: "直线上的" },
      { en: "target location", zh: "目标位置" }, { en: "target area", zh: "目标区域" },
      { en: "all enemies in a cone in front of you", zh: "前方锥形区域内的所有敌人" }
    ]
  },
  {
    title: "单位与数值", desc: "数字与单位之间不加空格；百分比保留。",
    entries: [
      { en: "second(s) / sec(s)", zh: "秒" }, { en: "minute(s)", zh: "分钟" },
      { en: "meter(s) / metre(s)", zh: "米" }, { en: "yard(s)", zh: "码" },
      { en: "unit(s)", zh: "单位" }, { en: "turn(s)", zh: "回合" },
      { en: "+15 per level", zh: "+15/级" }, { en: "150 magic damage", zh: "150点魔法伤害", note: "damage 前要补量词“点”" },
      { en: "120% attack damage", zh: "相当于攻击力120%", note: "百分比伤害改“相当于”结构" }
    ]
  },
  {
    title: "触发与参数", desc: "触发条件句首化，参数行按“标签：数值”直译。",
    entries: [
      { en: "every third attack / every 3rd attack", zh: "每第3次攻击" },
      { en: "every 3 seconds", zh: "每3秒" },
      { en: "attacks have a 25% chance to", zh: "攻击有25%的几率" },
      { en: "on hit", zh: "命中时" }, { en: "passive", zh: "被动" }, { en: "active", zh: "主动" },
      { en: "cooldown", zh: "冷却时间" }, { en: "range", zh: "射程" },
      { en: "mana cost", zh: "法力消耗" }, { en: "cast time", zh: "施法时间" },
      { en: "duration", zh: "持续时间" }, { en: "radius", zh: "半径" }
    ]
  }
];

const DEFAULT_EXAMPLES = [
  "Deals 150 magic damage to the target and stuns it for 1.5 seconds.",
  "Restores 200 health to the target ally and increases their movement speed by 20% for 3 seconds.",
  "Grants a shield that absorbs 300 damage for 4 seconds.",
  "Reduces the cooldown of all abilities by 2 seconds.",
  "Every third attack deals 60 bonus physical damage to all enemies in a cone in front of you.",
  "Teleports to the target location and silences all enemies within 5 meters for 2 seconds.",
  "Deals 80 magic damage to all enemies within 4 meters and slows them by 30% for 2 seconds.",
  "Heals the lowest health ally for 250 health over 3 seconds.",
  "Deals 120% attack damage as physical damage to the target.",
  "Attacks have a 25% chance to deal 40 bonus fire damage to nearby enemies.",
  "Passive: Every 3 seconds, deals 45 true damage to all enemies within 6 meters.",
  "Cooldown: 12 seconds. Mana Cost: 60."
];

const ALL_EXAMPLES = [
  ...DEFAULT_EXAMPLES,
  "Burns the target for 30 damage per second over 3 seconds.",
  "Increases the target's armor by 30% for 4 seconds.",
  "Dashes forward and grants a shield that absorbs 120 damage for 2 seconds.",
  "Knocks the target back 3 meters and stuns it for 1 second.",
  "Slows all enemies within 4 meters by 40% for 1.5 seconds.",
  "Stuns the target for 2 seconds and deals 50 magic damage to it."
];
