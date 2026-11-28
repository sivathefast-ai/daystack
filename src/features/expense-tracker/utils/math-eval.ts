/**
 * Safe recursive-descent arithmetic expression evaluator for inline amount entry.
 * Supports +, -, *, /, parentheses, and decimal numbers (e.g. "120+45*2" -> 210).
 * Never uses eval() or Function().
 */
export function evaluateMathExpression(
  raw: string
): { valid: true; value: number; isExpression: boolean } | { valid: false } {
  const cleaned = raw.replace(/,/g, "").replace(/\s+/g, "");
  if (!cleaned) return { valid: false };

  // Plain numeric literal check
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return { valid: true, value: Math.round(num * 100) / 100, isExpression: false };
    }
    return { valid: false };
  }

  // Only allow digits, decimal points, parentheses, and arithmetic operators
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) {
    return { valid: false };
  }

  let index = 0;

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (index < cleaned.length) {
      const op = cleaned[index];
      if (op !== "+" && op !== "-") break;
      index += 1;
      const right = parseTerm();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;

    while (index < cleaned.length) {
      const op = cleaned[index];
      if (op !== "*" && op !== "/") break;
      index += 1;
      const right = parseFactor();
      if (right === null) return null;
      if (op === "/") {
        if (right === 0) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number | null {
    if (index >= cleaned.length) return null;

    const ch = cleaned[index];
    if (ch === "+" || ch === "-") {
      index += 1;
      const inner = parseFactor();
      if (inner === null) return null;
      return ch === "-" ? -inner : inner;
    }

    if (ch === "(") {
      index += 1;
      const inner = parseExpression();
      if (inner === null || cleaned[index] !== ")") return null;
      index += 1;
      return inner;
    }

    const start = index;
    let seenDot = false;
    while (index < cleaned.length) {
      const c = cleaned[index];
      if (c >= "0" && c <= "9") {
        index += 1;
      } else if (c === "." && !seenDot) {
        seenDot = true;
        index += 1;
      } else {
        break;
      }
    }

    if (index === start) return null;
    const token = cleaned.slice(start, index);
    if (token === ".") return null;
    const num = Number(token);
    return Number.isFinite(num) ? num : null;
  }

  const result = parseExpression();
  if (result === null || index !== cleaned.length || !Number.isFinite(result)) {
    return { valid: false };
  }

  return {
    valid: true,
    value: Math.round(result * 100) / 100,
    isExpression: true,
  };
}
