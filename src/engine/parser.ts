/**
 * Regex Parser
 * 
 * Handles:
 * 1. Input validation
 * 2. Inserting explicit concatenation operators ('.')
 * 3. Converting infix notation to postfix (Shunting-Yard algorithm)
 * 
 * Supported operators:
 * - Union: |
 * - Kleene Star: *
 * - Kleene Plus: + (one or more)
 * - Optional: ? (zero or one)
 * - Concatenation: . (inserted implicitly)
 * - Grouping: ( )
 */

// Operator precedence (higher = binds tighter)
const PRECEDENCE: Record<string, number> = {
  '|': 1,  // union (lowest)
  '.': 2,  // concatenation
  '?': 3,  // optional
  '+': 3,  // one or more
  '*': 3,  // kleene star (highest)
};

const UNARY_OPS = new Set(['*', '+', '?']);
const BINARY_OPS = new Set(['|', '.']);
const ALL_OPS = new Set([...UNARY_OPS, ...BINARY_OPS]);

/**
 * Validate the input regex and return an error message if invalid.
 */
export function validateRegex(regex: string): string | null {
  if (!regex || regex.trim().length === 0) {
    return 'Please enter a regular expression.';
  }

  let parenDepth = 0;
  for (let i = 0; i < regex.length; i++) {
    const c = regex[i];
    if (c === '(') parenDepth++;
    if (c === ')') parenDepth--;
    if (parenDepth < 0) return `Unmatched closing parenthesis at position ${i + 1}.`;
  }
  if (parenDepth !== 0) return 'Unmatched opening parenthesis.';

  // Check for empty parens
  if (regex.includes('()')) return 'Empty parentheses are not allowed.';

  // Check for invalid operator positions
  for (let i = 0; i < regex.length; i++) {
    const c = regex[i];
    if (c === '|') {
      if (i === 0) return `Operator '|' cannot be at the start.`;
      if (i === regex.length - 1) return `Operator '|' cannot be at the end.`;
      const prev = regex[i - 1];
      if (prev === '|' || prev === '(') return `Invalid operator '|' at position ${i + 1}.`;
    }
    if (UNARY_OPS.has(c)) {
      if (i === 0) return `Operator '${c}' needs an operand before it.`;
      const prev = regex[i - 1];
      if (prev === '(' || prev === '|') return `Operator '${c}' at position ${i + 1} needs an operand.`;
    }
  }

  return null;
}

/**
 * Insert explicit concatenation operator '.' between:
 * - Two literals: ab → a.b
 * - Literal and '(': a( → a.(
 * - ')' and literal: )a → ).a
 * - ')' and '(': )( → ).(
 * - Unary op and literal: a*b → a*.b
 * - Unary op and '(': a*( → a*.(
 */
export function insertConcatOperator(regex: string): string {
  let result = '';
  for (let i = 0; i < regex.length; i++) {
    const c = regex[i];
    result += c;

    if (i + 1 < regex.length) {
      const next = regex[i + 1];

      // Cases where we need to insert '.'
      const needsConcat =
        // After a literal or closing paren or unary op, before a literal or opening paren
        (isLiteral(c) || c === ')' || UNARY_OPS.has(c)) &&
        (isLiteral(next) || next === '(');

      if (needsConcat) {
        result += '.';
      }
    }
  }
  return result;
}

/**
 * Convert infix regex (with explicit concat '.') to postfix using Shunting-Yard.
 */
export function infixToPostfix(infix: string): string {
  let output = '';
  const stack: string[] = [];

  for (const c of infix) {
    if (isLiteral(c)) {
      output += c;
    } else if (c === '(') {
      stack.push(c);
    } else if (c === ')') {
      while (stack.length > 0 && stack[stack.length - 1] !== '(') {
        output += stack.pop()!;
      }
      stack.pop(); // remove '('
    } else if (ALL_OPS.has(c)) {
      while (
        stack.length > 0 &&
        stack[stack.length - 1] !== '(' &&
        (PRECEDENCE[stack[stack.length - 1]] || 0) >= (PRECEDENCE[c] || 0)
      ) {
        output += stack.pop()!;
      }
      stack.push(c);
    }
  }

  while (stack.length > 0) {
    output += stack.pop()!;
  }

  return output;
}

/**
 * Check if a character is a literal (not an operator or parenthesis).
 */
function isLiteral(c: string): boolean {
  return c !== '(' && c !== ')' && !ALL_OPS.has(c);
}

/**
 * Full parse pipeline: validate → insert concat → convert to postfix.
 * Returns the postfix string or throws with a descriptive error.
 */
export function parseRegex(regex: string): { postfix: string; withConcat: string } {
  const error = validateRegex(regex);
  if (error) throw new Error(error);

  const withConcat = insertConcatOperator(regex);
  const postfix = infixToPostfix(withConcat);

  return { postfix, withConcat };
}

/**
 * Extract the alphabet (unique input symbols) from a regex string.
 */
export function extractAlphabet(regex: string): string[] {
  const symbols = new Set<string>();
  for (const c of regex) {
    if (isLiteral(c)) {
      symbols.add(c);
    }
  }
  return Array.from(symbols).sort();
}
