/** Tiny safe arithmetic-evaluator for simulator formulas.
 *
 *  Formulas arrive as strings from generated spec JSON — never hand `eval` untrusted content, so
 *  this is a hand-rolled recursive-descent parser producing an AST that is compiled once and
 *  evaluated against a parameter scope on every slider move.
 *
 *  Grammar: unary +- → power ** (right-assoc) → binary * / % → binary + -; parentheses, numbers,
 *  parameter identifiers, and a small allow-list of functions (min/max/abs/round/floor/ceil/
 *  sqrt/pow). Everything else — property access, calls on unknown names, keywords — is rejected
 *  at compile time, so a bad generated spec fails validation, not at runtime. */

export class FormulaError extends Error {}

type Node =
  | { kind: "number"; value: number }
  | { kind: "param"; name: string }
  | { kind: "unary"; op: "+" | "-"; operand: Node }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "%"; left: Node; right: Node }
  | { kind: "call"; fn: KnownFn; args: Node[] };

const KNOWN_FNS = new Set(["min", "max", "abs", "round", "floor", "ceil", "sqrt", "pow"]);
type KnownFn = "min" | "max" | "abs" | "round" | "floor" | "ceil" | "sqrt" | "pow";

interface LexerStep {
  next(): string | null;
  peek(): string | null;
  skipSpaces(): void;
}

function fail(message: string): never {
  throw new FormulaError(message);
}

function tokenize(input: string): string[] {
  const tokenPattern = /\s*(?:(\d+(?:\.\d+)?)|([a-zA-Z_][a-zA-Z0-9_]*)|(\*\*|[-+*/%^(),]))/y;
  const tokens: string[] = [];
  let index = 0;
  while (index < input.length) {
    tokenPattern.lastIndex = index;
    const match = tokenPattern.exec(input);
    if (!match) {
      // Only trailing whitespace is allowed to remain.
      if (/^\s*$/.test(input.slice(index))) break;
      fail(`unexpected character at position ${index}`);
    }
    const [consumed, numberLit, identifier, operator] = match;
    if (numberLit !== undefined) tokens.push(`n:${numberLit}`);
    else if (identifier !== undefined) tokens.push(identifier);
    else if (operator !== undefined) tokens.push(operator);
    else fail("unexpected token");
    index += consumed.length;
  }
  if (tokens.length === 0) fail("empty formula");
  return tokens;
}

export type Scope = Record<string, number>;

/** Parses the expression into an AST, or throws FormulaError with a readable message. */
export function compileFormula(formula: string): (scope: Scope) => number {
  const tokens = tokenize(formula);
  let position = 0;

  const peek = () => tokens[position] ?? null;
  const consume = (token: string, description: string) => {
    if (tokens[position] !== token) fail(`expected ${description}`);
    position += 1;
  };

  function parseExpression(): Node {
    return parseAdditive();
  }

  type BinaryOp = "+" | "-" | "*" | "/" | "%";
  const parseBinary = (next: () => Node, ops: string[]): Node => {
    let left = next();
    for (;;) {
      const op = ops.find((candidate) => peek() === candidate);
      if (!op) break;
      position += 1;
      left = { kind: "binary", op: op as BinaryOp, left, right: next() };
    }
    return left;
  };

  function parseAdditive(): Node {
    return parseBinary(parseMultiplicative, ["+", "-"]);
  }
  function parseMultiplicative(): Node {
    return parseBinary(parsePower, ["*", "/", "%"]);
  }

  function parsePower(): Node {
    const base = parseUnary();
    if (peek() !== "^" && peek() !== "**") return base;
    position += 1;
    const exponent = parsePower(); // right-assoc
    return { kind: "call", fn: "pow", args: [base, exponent] };
  }

  function parseUnary(): Node {
    const token = peek();
    if (token === "-") {
      position += 1;
      return { kind: "unary", op: "-", operand: parseUnary() };
    }
    if (token === "+") {
      position += 1;
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): Node {
    const token = peek();
    if (token === null) fail("unexpected end of formula");
    position += 1;

    if (token.startsWith("n:")) {
      const value = Number(token.slice(2));
      if (!Number.isFinite(value)) fail("invalid number literal");
      return { kind: "number", value };
    }

    if (token === "(") {
      const inner = parseExpression();
      consume(")", ")");
      return inner;
    }

    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(token)) {
      if (KNOWN_FNS.has(token)) {
        consume("(", "opening ( after function call");
        const args: Node[] = [];
        if (peek() !== ")") {
          args.push(parseExpression());
          while (peek() === ",") {
            position += 1;
            args.push(parseExpression());
          }
        }
        consume(")", "closing ) after function arguments");
        return { kind: "call", fn: token as KnownFn, args };
      }
      return { kind: "param", name: token };
    }

    fail(`unexpected token "${token}"`);
  }

  const root = parseExpression();
  if (position !== tokens.length) fail(`unexpected token "${tokens[position]}"`);

  return (scope: Scope) => evaluate(root, scope);
}

const IEEE = (value: number): number => {
  if (!Number.isFinite(value)) fail("division by zero (or overflow) while evaluating a formula");
  return value;
};

function evaluate(node: Node, scope: Scope): number {
  switch (node.kind) {
    case "number":
      return node.value;
    case "param": {
      const value = scope[node.name];
      if (typeof value !== "number" || !Number.isFinite(value)) fail(`unknown parameter "${node.name}"`);
      return value;
    }
    case "unary":
      return node.op === "-" ? -evaluate(node.operand, scope) : evaluate(node.operand, scope);
    case "binary": {
      const left = evaluate(node.left, scope);
      const right = evaluate(node.right, scope);
      switch (node.op) {
        case "+": return left + right;
        case "-": return left - right;
        case "*": return left * right;
        case "/": return left === 0 && right === 0 ? 0 : IEEE(left / right);
        case "%": return right === 0 ? 0 : IEEE(left % right);
      }
    }
    case "call": {
      const args = node.args.map((arg) => evaluate(arg, scope));
      switch (node.fn) {
        case "min": return Math.min(...args);
        case "max": return Math.max(...args);
        case "abs": return Math.abs(args[0]);
        case "round": return args.length === 2 ? Math.round(args[0] / args[1]) * args[1] : Math.round(args[0]);
        case "floor": return Math.floor(args[0]);
        case "ceil": return Math.ceil(args[0]);
        case "sqrt": return args[0] < 0 ? 0 : Math.sqrt(args[0]);
        case "pow": return IEEE(args[0] ** args[1]);
      }
    }
  }
}

/**
 * Evaluates every output against the parameter scope, resolving outputs that reference
 * other outputs (in any declaration order) by iterating until no further output can be
 * computed. Outputs that never resolve (unknown names, cycles, uncompiled formulas)
 * map to null instead of throwing.
 */
export function evaluateOutputs(
  outputs: { name: string }[],
  compiled: Record<string, ((scope: Scope) => number) | undefined>,
  baseScope: Scope,
): Record<string, number | null> {
  const values: Record<string, number | null> = {};
  const scope: Scope = { ...baseScope };
  const remaining = new Set(outputs.map((o) => o.name));
  for (let pass = 0; pass < outputs.length && remaining.size > 0; pass++) {
    let progressed = false;
    for (const name of [...remaining]) {
      const fn = compiled[name];
      if (!fn) {
        values[name] = null;
        remaining.delete(name);
        progressed = true;
        continue;
      }
      try {
        const value = fn(scope);
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        values[name] = value;
        scope[name] = value;
        remaining.delete(name);
        progressed = true;
      } catch {
        // A dependency (param or earlier output) is not in scope yet — retry next pass.
      }
    }
    if (!progressed) break;
  }
  for (const name of remaining) values[name] = null;
  return values;
}

/** Compiles every output formula of a spec once; throws FormulaError on the first bad formula. */
export function compileSpecFormulas(spec: { params: { name: string }[]; outputs?: { name: string; formula: string }[] }) {
  const compiled: Record<string, (scope: Scope) => number> = {};
  for (const output of spec.outputs ?? []) {
    compiled[output.name] = compileFormula(output.formula);
  }
  return compiled;
}
