/**
 * Data models for SymPy Equation GUI frontend
 */

class NodeType {
    static SYMBOL = "symbol";
    static OPERATOR = "operator";
    static FUNCTION = "function";
}

class EquationNode {
    constructor(type, value, children = null) {
        this.type = type;
        this.value = value;
        this.children = children || [];
    }

    toJSON() {
        return {
            type: this.type,
            value: this.value,
            children: this.children.map(child => child.toJSON())
        };
    }

    static fromJSON(data) {
        const node = new EquationNode(data.type, data.value);
        if (data.children) {
            node.children = data.children.map(child => EquationNode.fromJSON(child));
        }
        return node;
    }

    clone() {
        return EquationNode.fromJSON(this.toJSON());
    }

    // Helper methods for building equations
    static createSymbol(value) {
        return new EquationNode(NodeType.SYMBOL, value);
    }

    static createOperator(value, ...children) {
        return new EquationNode(NodeType.OPERATOR, value, children);
    }

    static createFunction(value, argument) {
        return new EquationNode(NodeType.FUNCTION, value, [argument]);
    }

    // Validation methods
    isValid() {
        try {
            this.validate();
            return true;
        } catch (error) {
            return false;
        }
    }

    validate() {
        if (!this.type || !Object.values(NodeType).includes(this.type)) {
            throw new Error(`Invalid node type: ${this.type}`);
        }

        if (this.type === NodeType.SYMBOL) {
            if (!this.value || typeof this.value !== 'string') {
                throw new Error('Symbol node must have a string value');
            }
        } else if (this.type === NodeType.OPERATOR) {
            const binaryOps = ['+', '-', '*', '/', '^', '=', '≠', '<', '>', '≤', '≥'];
            const unaryOps = ['-'];

            if (binaryOps.includes(this.value)) {
                if (this.children.length !== 2) {
                    throw new Error(`Binary operator ${this.value} must have exactly 2 children`);
                }
            } else if (unaryOps.includes(this.value)) {
                if (this.children.length !== 1) {
                    throw new Error(`Unary operator ${this.value} must have exactly 1 child`);
                }
            } else {
                throw new Error(`Unknown operator: ${this.value}`);
            }
        } else if (this.type === NodeType.FUNCTION) {
            if (!this.value || typeof this.value !== 'string') {
                throw new Error('Function node must have a string value');
            }
            if (this.children.length !== 1) {
                throw new Error(`Function ${this.value} must have exactly 1 child`);
            }
        }

        // Validate children recursively
        this.children.forEach(child => child.validate());
    }

    // Utility methods
    getAllSymbols() {
        const symbols = new Set();

        if (this.type === NodeType.SYMBOL) {
            symbols.add(this.value);
        }

        this.children.forEach(child => {
            child.getAllSymbols().forEach(symbol => symbols.add(symbol));
        });

        return symbols;
    }

    toString() {
        if (this.type === NodeType.SYMBOL) {
            return this.value;
        } else if (this.type === NodeType.OPERATOR) {
            if (this.children.length === 1) {
                return `${this.value}(${this.children[0].toString()})`;
            } else if (this.children.length === 2) {
                const left = this.children[0].toString();
                const right = this.children[1].toString();
                return `(${left} ${this.value} ${right})`;
            }
        } else if (this.type === NodeType.FUNCTION) {
            return `${this.value}(${this.children[0].toString()})`;
        }
        return '[invalid]';
    }

    // LaTeX representation
    toLatex() {
        if (this.type === NodeType.SYMBOL) {
            if (this.value === 'pi') return '\\pi';
            if (this.value === 'E') return 'e';
            return this.value;
        } else if (this.type === NodeType.OPERATOR) {
            if (this.children.length === 1) {
                if (this.value === '-') {
                    return `-${this.children[0].toLatex()}`;
                }
            } else if (this.children.length === 2) {
                const left = this.children[0].toLatex();
                const right = this.children[1].toLatex();

                switch (this.value) {
                    case '+': return `${left} + ${right}`;
                    case '-': return `${left} - ${right}`;
                    case '*': return `${left} \\cdot ${right}`;
                    case '/': return `\\frac{${left}}{${right}}`;
                    case '^': return `${left}^{${right}}`;
                    case '=': return `${left} = ${right}`;
                    case '≠': return `${left} \\neq ${right}`;
                    case '<': return `${left} < ${right}`;
                    case '>': return `${left} > ${right}`;
                    case '≤': return `${left} \\leq ${right}`;
                    case '≥': return `${left} \\geq ${right}`;
                    default: return `${left} ${this.value} ${right}`;
                }
            }
        } else if (this.type === NodeType.FUNCTION) {
            const arg = this.children[0].toLatex();
            switch (this.value) {
                case 'sqrt': return `\\sqrt{${arg}}`;
                case 'sin': return `\\sin(${arg})`;
                case 'cos': return `\\cos(${arg})`;
                case 'tan': return `\\tan(${arg})`;
                case 'csc': return `\\csc(${arg})`;
                case 'sec': return `\\sec(${arg})`;
                case 'cot': return `\\cot(${arg})`;
                case 'ln': return `\\ln(${arg})`;
                case 'log': return `\\log(${arg})`;
                case 'exp': return `\\exp(${arg})`;
                default: return `${this.value}(${arg})`;
            }
        }
        return '[invalid]';
    }
}

class SymbolDefinition {
    constructor(type, value, category, displayName = null, tooltip = null) {
        this.type = type;           // 'symbol', 'operator', 'function'
        this.value = value;         // actual symbol value
        this.category = category;   // category for organization
        this.displayName = displayName || value;
        this.tooltip = tooltip || this.displayName;
    }
}

// Predefined symbol definitions
const SYMBOL_DEFINITIONS = [
    // Numbers and variables
    new SymbolDefinition('symbol', '0', 'numbers', '0'),
    new SymbolDefinition('symbol', '1', 'numbers', '1'),
    new SymbolDefinition('symbol', '2', 'numbers', '2'),
    new SymbolDefinition('symbol', '3', 'numbers', '3'),
    new SymbolDefinition('symbol', '4', 'numbers', '4'),
    new SymbolDefinition('symbol', '5', 'numbers', '5'),
    new SymbolDefinition('symbol', '6', 'numbers', '6'),
    new SymbolDefinition('symbol', '7', 'numbers', '7'),
    new SymbolDefinition('symbol', '8', 'numbers', '8'),
    new SymbolDefinition('symbol', '9', 'numbers', '9'),
    new SymbolDefinition('symbol', 'π', 'constants', 'π (pi)', 'Pi constant'),
    new SymbolDefinition('symbol', 'e', 'constants', 'e', 'Euler\'s number'),

    // Variables
    new SymbolDefinition('symbol', 'x', 'variables', 'x'),
    new SymbolDefinition('symbol', 'y', 'variables', 'y'),
    new SymbolDefinition('symbol', 'z', 'variables', 'z'),
    new SymbolDefinition('symbol', 'a', 'variables', 'a'),
    new SymbolDefinition('symbol', 'b', 'variables', 'b'),
    new SymbolDefinition('symbol', 'c', 'variables', 'c'),

    // Operators
    new SymbolDefinition('operator', '+', 'arithmetic', '+', 'Addition'),
    new SymbolDefinition('operator', '-', 'arithmetic', '-', 'Subtraction'),
    new SymbolDefinition('operator', '×', 'arithmetic', '×', 'Multiplication'),
    new SymbolDefinition('operator', '÷', 'arithmetic', '÷', 'Division'),
    new SymbolDefinition('operator', '^', 'exponents', '^', 'Exponentiation'),
    new SymbolDefinition('operator', '=', 'comparison', '=', 'Equal to'),
    new SymbolDefinition('operator', '≠', 'comparison', '≠', 'Not equal to'),
    new SymbolDefinition('operator', '<', 'comparison', '<', 'Less than'),
    new SymbolDefinition('operator', '>', 'comparison', '>', 'Greater than'),
    new SymbolDefinition('operator', '≤', 'comparison', '≤', 'Less than or equal'),
    new SymbolDefinition('operator', '≥', 'comparison', '≥', 'Greater than or equal'),

    // Functions
    new SymbolDefinition('function', 'sin', 'trig', 'sin', 'Sine function'),
    new SymbolDefinition('function', 'cos', 'trig', 'cos', 'Cosine function'),
    new SymbolDefinition('function', 'tan', 'trig', 'tan', 'Tangent function'),
    new SymbolDefinition('function', 'csc', 'trig', 'csc', 'Cosecant function'),
    new SymbolDefinition('function', 'sec', 'trig', 'sec', 'Secant function'),
    new SymbolDefinition('function', 'cot', 'trig', 'cot', 'Cotangent function'),
    new SymbolDefinition('function', '√', 'algebraic', '√', 'Square root'),

    // Brackets
    new SymbolDefinition('bracket', '(', 'brackets', '(', 'Left parenthesis'),
    new SymbolDefinition('bracket', ')', 'brackets', ')', 'Right parenthesis'),
    new SymbolDefinition('bracket', '[', 'brackets', '[', 'Left bracket'),
    new SymbolDefinition('bracket', ']', 'brackets', ']', 'Right bracket'),
    new SymbolDefinition('bracket', '{', 'brackets', '{', 'Left brace'),
    new SymbolDefinition('bracket', '}', 'brackets', '}', 'Right brace'),
];

// Export for use in other modules
window.NodeType = NodeType;
window.EquationNode = EquationNode;
window.SymbolDefinition = SymbolDefinition;
window.SYMBOL_DEFINITIONS = SYMBOL_DEFINITIONS;
