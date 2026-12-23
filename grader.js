/*
 * 物理词卡 · 本地判分器
 * 纯函数，无 DOM 依赖：先在浏览器里瞬时判断；拿不准的答案交给 AI 复核。
 */
(function (root) {
  "use strict";

  var CONTRASTS = [
    ["速度", "速率"],
    ["位移", "路程"],
    ["位移", "距离"],
    ["标量积", "矢量积"],
    ["标量", "矢量"],
    ["点积", "叉积"],
    ["动能", "势能"],
    ["引力", "弹性"],
    ["重力", "弹性"],
    ["波节", "波腹"],
    ["相长", "相消"],
    ["等温", "绝热"],
    ["等温", "等压"],
    ["等温", "等容"],
    ["绝热", "等压"],
    ["绝热", "等容"],
    ["等压", "等容"],
    ["单原子", "双原子"],
    ["角速度", "角加速度"],
    ["频率", "周期"],
    ["振幅", "波长"],
    ["静摩擦", "滑动摩擦"],
    ["静摩擦", "动摩擦"],
    ["滑动摩擦", "滚动摩擦"]
  ];

  // [肯定形式, 否定形式]：如“弹性”与“非弹性”不能互判为对。
  var NEGATIONS = [
    ["弹性", "非弹性"],
    ["可逆", "不可逆"],
    ["均匀", "非均匀"],
    ["保守", "非保守"],
    ["相干", "非相干"]
  ];

  // 学生答案里多出这些限定词，往往意味着概念被偷换（如 动能 → 动能定理）。
  var QUALIFIERS = ["守恒", "定律", "定理", "公式", "方程", "过程", "现象", "系数", "常数", "条件", "关系"];

  var targetCache = new Map();

  function isCJK(ch) {
    return /[\u3400-\u9fff]/.test(ch);
  }

  function hasCJK(value) {
    return /[\u3400-\u9fff]/.test(value);
  }

  /**
   * 把中文回答整理成用于比较的规范形式。
   * 只去掉标点、空白、语气/引导词与“的”，不动实词。
   */
  function normalizeZh(input) {
    var s = String(input == null ? "" : input).trim().toLowerCase();
    s = s.replace(/[\s\u3000\u200b-\u200d\ufeff]+/g, "");
    s = s.replace(/[，,。.、；;：:！!？?（）()\[\]【】{}《》〈〉“”"'‘’·•—–\-_/\\|~`@#$%^&*+=…]/g, "");

    for (var i = 0; i < 3; i += 1) {
      var before = s;
      s = s.replace(/^(它的|这个的|该的|中文的|中文|释义|含义|意思|翻译|答案|概念|术语)/, "");
      s = s.replace(/^(是|为|指|即|就是|叫做|称为|一种|表示)/, "");
      if (s === before) break;
    }
    s = s.replace(/^(是指|意思是|意为|指的是)/, "");
    s = s.replace(/(的意思|的含义|是指|表示|指的是|之意|之义)$/, "");
    s = s.replace(/的/g, "");
    return s;
  }

  function splitVariants(text, push) {
    String(text == null ? "" : text)
      .split(/[；;]/)
      .forEach(function (segment) {
        var seg = segment.trim();
        if (!seg) return;
        push(seg);
        var noParen = seg.replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim();
        if (noParen && noParen !== seg) push(noParen);
      });
  }

  function getTargets(word) {
    if (!word) return { norms: new Set(), list: [] };
    if (targetCache.has(word.id)) return targetCache.get(word.id);

    var rawVariants = [];
    splitVariants(word.zh, function (v) { rawVariants.push(v); });
    (word.alt || []).forEach(function (alt) {
      splitVariants(alt, function (v) { rawVariants.push(v); });
    });

    var seen = new Set();
    var list = [];
    rawVariants.forEach(function (raw) {
      var norm = normalizeZh(raw);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      list.push({
        norm: norm,
        raw: raw,
        chars: new Set(Array.from(norm).filter(isCJK))
      });
    });

    var result = { norms: seen, list: list };
    targetCache.set(word.id, result);
    return result;
  }

  function bigrams(str) {
    var out = [];
    for (var i = 0; i < str.length - 1; i += 1) out.push(str.slice(i, i + 2));
    return out;
  }

  /** 字符二元组的 Dice 相似度，范围 0–1。 */
  function similarity(a, b) {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    var left = bigrams(a);
    var right = bigrams(b);
    var pool = new Map();
    right.forEach(function (g) { pool.set(g, (pool.get(g) || 0) + 1); });
    var shared = 0;
    left.forEach(function (g) {
      var count = pool.get(g) || 0;
      if (count > 0) {
        shared += 1;
        pool.set(g, count - 1);
      }
    });
    return (2 * shared) / (left.length + right.length);
  }

  function coverage(targetChars, userNorm) {
    if (!targetChars.size) return 0;
    var shared = 0;
    targetChars.forEach(function (ch) {
      if (userNorm.indexOf(ch) !== -1) shared += 1;
    });
    return shared / targetChars.size;
  }

  function hasContrast(targetNorm, userNorm) {
    var i;
    for (i = 0; i < CONTRASTS.length; i += 1) {
      var a = CONTRASTS[i][0];
      var b = CONTRASTS[i][1];
      var ta = targetNorm.indexOf(a) !== -1;
      var tb = targetNorm.indexOf(b) !== -1;
      if (ta && tb) continue; // 参考释义同时包含两个概念（如“角速度与角速率”）时不判冲突
      var ua = userNorm.indexOf(a) !== -1;
      var ub = userNorm.indexOf(b) !== -1;
      if (ta && !ua && ub) return true;
      if (!ta && ua && !ub) return true;
    }
    for (i = 0; i < NEGATIONS.length; i += 1) {
      var base = NEGATIONS[i][0];
      var neg = NEGATIONS[i][1];
      var tn = targetNorm.indexOf(neg) !== -1;
      var tb2 = targetNorm.indexOf(base) !== -1;
      var un = userNorm.indexOf(neg) !== -1;
      if (tn) {
        if (!un) return true;
      } else if (tb2 && un) {
        return true;
      }
    }
    /* “频率”与“角频率 / 圆频率”是包含关系，上面的对比词表无法直接判断，单独处理。 */
    var targetAngular = targetNorm.indexOf("角频率") !== -1 || targetNorm.indexOf("圆频率") !== -1;
    var userAngular = userNorm.indexOf("角频率") !== -1 || userNorm.indexOf("圆频率") !== -1;
    if (targetAngular) {
      if (!userAngular) return true;
    } else if (targetNorm.indexOf("频率") !== -1 && userAngular) {
      return true;
    }
    return false;
  }

  function hasAddedQualifier(targetNorm, userNorm) {
    for (var i = 0; i < QUALIFIERS.length; i += 1) {
      var token = QUALIFIERS[i];
      if (userNorm.indexOf(token) !== -1 && targetNorm.indexOf(token) === -1) return true;
    }
    return false;
  }

  /**
   * 本地判分。
   * decision: correct（很确定）| wrong（很确定）| uncertain（需要 AI 或宽松回退）
   * fallbackCorrect: 在无法调用 AI 时，本地按“意思相近即可”给出的兜底结论。
   */
  function gradeLocal(word, rawAnswer) {
    var started = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    function ms() {
      var now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      return Math.max(0.1, Math.round((now - started) * 10) / 10);
    }

    var raw = String(rawAnswer == null ? "" : rawAnswer).trim();
    var targets = getTargets(word);
    var u = normalizeZh(raw);

    if (!u) {
      return { decision: "wrong", fallbackCorrect: false, reason: "empty", ms: ms() };
    }
    if (targets.norms.has(u)) {
      return { decision: "correct", fallbackCorrect: true, reason: "exact", ms: ms() };
    }
    if (!hasCJK(u)) {
      return { decision: "wrong", fallbackCorrect: false, reason: "non_chinese", ms: ms() };
    }
    if (u.length > 48) {
      return { decision: "uncertain", fallbackCorrect: false, reason: "too_long", ms: ms() };
    }

    var best = null;
    var strong = null;

    targets.list.forEach(function (target) {
      var conflict = hasContrast(target.norm, u);
      if (!conflict && u.length >= 3 && target.norm.length >= 3 &&
          target.norm.indexOf(u) !== -1 && (u.length / target.norm.length) >= 0.8) {
        strong = { reason: "partial", norm: target.norm };
      }
      var sim = similarity(u, target.norm);
      var cover = coverage(target.chars, u);
      var cand = {
        norm: target.norm,
        len: target.norm.length,
        sim: sim,
        cover: cover,
        conflict: conflict
      };
      if (!best) {
        best = cand;
      } else if (best.conflict && !cand.conflict) {
        best = cand;
      } else if (best.conflict === cand.conflict) {
        if (cand.sim > best.sim || (cand.sim === best.sim && cand.cover > best.cover)) best = cand;
      }
    });

    if (strong && !hasAddedQualifier(strong.norm, u)) {
      return { decision: "correct", fallbackCorrect: true, reason: "contains", ms: ms() };
    }

    if (best && !best.conflict && !hasAddedQualifier(best.norm, u) && u.length >= 2 && best.sim >= 0.86) {
      return { decision: "correct", fallbackCorrect: true, reason: "similar", ms: ms() };
    }

    var fallbackCorrect = false;
    if (best && !best.conflict && !hasAddedQualifier(best.norm, u)) {
      var closeInLength = Math.abs(u.length - best.len) <= 1;
      fallbackCorrect = best.sim >= 0.55 || (best.cover >= 0.8 && closeInLength);
    }

    return {
      decision: "uncertain",
      fallbackCorrect: fallbackCorrect,
      reason: "borderline",
      sim: best ? Math.round(best.sim * 100) / 100 : 0,
      cover: best ? Math.round(best.cover * 100) / 100 : 0,
      conflict: !!(best && best.conflict),
      ms: ms()
    };
  }

  root.PhysicsGrader = {
    normalizeZh: normalizeZh,
    getTargets: getTargets,
    similarity: similarity,
    gradeLocal: gradeLocal,
    _internal: {
      hasContrast: hasContrast,
      hasAddedQualifier: hasAddedQualifier
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
