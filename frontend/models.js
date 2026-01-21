/**
 * Data models for SymPy Equation GUI frontend
 */

class NodeType {
    static SYMBOL = "symbol";
    static OPERATOR = "operator";
    static FUNCTION = "function";
    static GROUP = "group";  // For parentheses/brackets
}

class EquationNode {
    constructor(type, value, children = null) {
        this.type = type;
        this.value = value;
        this.children = children || [];
        this.isPlaceholder = false;
        this.placeholderId = null;
        this.nodeId = null;
        this.isEditing = false;
    }

    toJSON() {
        const json = {
            type: this.type,
            value: this.value,
            children: this.children.map(child => child.toJSON())
        };
        if (this.isPlaceholder) {
            json.isPlaceholder = true;
            json.placeholderId = this.placeholderId;
        }
        if (this.nodeId) {
            json.nodeId = this.nodeId;
        }
        return json;
    }

    static fromJSON(data) {
        const node = new EquationNode(data.type, data.value);
        if (data.children) {
            node.children = data.children.map(child => EquationNode.fromJSON(child));
        }
        if (data.isPlaceholder) {
            node.isPlaceholder = true;
            node.placeholderId = data.placeholderId;
        }
        if (data.nodeId) {
            node.nodeId = data.nodeId;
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

    static createGroup(bracketType, content) {
        // bracketType: '()', '[]', or '{}'
        const node = new EquationNode(NodeType.GROUP, bracketType, [content]);
        return node;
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

        // Skip validation for placeholders
        if (this.isPlaceholder || this.value === '□' || this.value === '?') {
            return;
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
        } else if (this.type === NodeType.GROUP) {
            if (this.children.length !== 1) {
                throw new Error('Group must have exactly 1 child');
            }
        }

        // Validate children recursively
        this.children.forEach(child => child.validate());
    }

    // Check if this node or any children contain placeholders
    hasPlaceholders() {
        if (this.isPlaceholder || this.value === '□' || this.value === '?') {
            return true;
        }
        for (const child of this.children) {
            if (child.hasPlaceholders()) {
                return true;
            }
        }
        return false;
    }

    // Get the node ID (for block-based operations)
    getNodeId() {
        return this.nodeId;
    }

    // Utility methods
    getAllSymbols() {
        const symbols = new Set();

        if (this.type === NodeType.SYMBOL && !this.isPlaceholder && this.value !== '□') {
            symbols.add(this.value);
        }

        this.children.forEach(child => {
            child.getAllSymbols().forEach(symbol => symbols.add(symbol));
        });

        return symbols;
    }

    // Get all variables (exclude numbers and constants)
    getVariables() {
        const symbols = this.getAllSymbols();
        const variables = new Set();
        const nonVariables = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 
                             'π', 'e', 'pi', 'E', '□', '?'];
        
        symbols.forEach(symbol => {
            // Check if it's a number
            if (!nonVariables.includes(symbol) && isNaN(parseFloat(symbol))) {
                variables.add(symbol);
            }
        });
        
        return variables;
    }

    toString() {
        // Handle placeholders
        if (this.isPlaceholder || this.value === '□' || this.value === '?') {
            return '?';
        }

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
        } else if (this.type === NodeType.GROUP) {
            const content = this.children[0].toString();
            if (this.value === '()') return `(${content})`;
            if (this.value === '[]') return `[${content}]`;
            if (this.value === '{}') return `{${content}}`;
            return `(${content})`;
        }
        return '[invalid]';
    }

    // LaTeX representation
    toLatex() {
        // Handle placeholders
        if (this.isPlaceholder || this.value === '□' || this.value === '?') {
            return '\\square';
        }

        if (this.type === NodeType.SYMBOL) {
            if (this.value === 'pi' || this.value === 'π') return '\\pi';
            if (this.value === 'E' || this.value === 'e') return 'e';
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
                    case '^': return `{${left}}^{${right}}`;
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
                case 'sin': return `\\sin\\left(${arg}\\right)`;
                case 'cos': return `\\cos\\left(${arg}\\right)`;
                case 'tan': return `\\tan\\left(${arg}\\right)`;
                case 'csc': return `\\csc\\left(${arg}\\right)`;
                case 'sec': return `\\sec\\left(${arg}\\right)`;
                case 'cot': return `\\cot\\left(${arg}\\right)`;
                case 'asin': return `\\arcsin\\left(${arg}\\right)`;
                case 'acos': return `\\arccos\\left(${arg}\\right)`;
                case 'atan': return `\\arctan\\left(${arg}\\right)`;
                case 'ln': return `\\ln\\left(${arg}\\right)`;
                case 'log': return `\\log\\left(${arg}\\right)`;
                case 'exp': return `e^{${arg}}`;
                case 'abs': return `\\left|${arg}\\right|`;
                default: return `\\mathrm{${this.value}}\\left(${arg}\\right)`;
            }
        } else if (this.type === NodeType.GROUP) {
            const content = this.children[0].toLatex();
            if (this.value === '()') return `\\left(${content}\\right)`;
            if (this.value === '[]') return `\\left[${content}\\right]`;
            if (this.value === '{}') return `\\left\\{${content}\\right\\}`;
            return `\\left(${content}\\right)`;
        }
        return '[invalid]';
    }

    // Convert to SymPy code for evaluation
    toSympyCode() {
        // Handle placeholders - they can't be evaluated
        if (this.isPlaceholder || this.value === '□' || this.value === '?') {
            throw new Error('Cannot convert placeholder to SymPy code');
        }

        if (this.type === NodeType.SYMBOL) {
            // Convert special symbols
            if (this.value === 'π') return 'pi';
            if (this.value === 'e') return 'E';
            return this.value;
        } else if (this.type === NodeType.OPERATOR) {
            if (this.children.length === 2) {
                const left = this.children[0].toSympyCode();
                const right = this.children[1].toSympyCode();

                switch (this.value) {
                    case '+': return `(${left}) + (${right})`;
                    case '-': return `(${left}) - (${right})`;
                    case '*': return `(${left}) * (${right})`;
                    case '/': return `(${left}) / (${right})`;
                    case '^': return `(${left}) ** (${right})`;
                    case '=': return `Eq(${left}, ${right})`;
                    default: return `(${left}) ${this.value} (${right})`;
                }
            }
        } else if (this.type === NodeType.FUNCTION) {
            const arg = this.children[0].toSympyCode();
            switch (this.value) {
                case 'sqrt': return `sqrt(${arg})`;
                case 'sin': return `sin(${arg})`;
                case 'cos': return `cos(${arg})`;
                case 'tan': return `tan(${arg})`;
                case 'csc': return `csc(${arg})`;
                case 'sec': return `sec(${arg})`;
                case 'cot': return `cot(${arg})`;
                case 'asin': return `asin(${arg})`;
                case 'acos': return `acos(${arg})`;
                case 'atan': return `atan(${arg})`;
                case 'ln': return `log(${arg})`;
                case 'log': return `log(${arg}, 10)`;
                case 'exp': return `exp(${arg})`;
                case 'abs': return `Abs(${arg})`;
                default: return `${this.value}(${arg})`;
            }
        } else if (this.type === NodeType.GROUP) {
            // Groups are just for visual grouping, convert content directly
            return `(${this.children[0].toSympyCode()})`;
        }
        return '';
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
    // Values section - Numbers and Variables together
    new SymbolDefinition('number-input', 'number', 'values', '123', 'Type any number (including decimals)'),
    new SymbolDefinition('variable-input', 'x', 'values', 'abc', 'Type any variable name (defaults to x)'),

    // Constants
    new SymbolDefinition('symbol', 'π', 'constants', 'π', 'Pi constant (3.14159...)'),
    new SymbolDefinition('symbol', 'e', 'constants', 'e', 'Euler\'s number (2.71828...)'),

    // Operators (including exponent)
    new SymbolDefinition('operator', '+', 'operators', '+', 'Addition'),
    new SymbolDefinition('operator', '-', 'operators', '-', 'Subtraction'),
    new SymbolDefinition('operator', '×', 'operators', '×', 'Multiplication'),
    new SymbolDefinition('operator', '÷', 'operators', '÷', 'Division'),
    new SymbolDefinition('operator', '^', 'operators', '^', 'Exponentiation'),

    // Comparison
    new SymbolDefinition('operator', '=', 'comparison', '=', 'Equal to'),
    new SymbolDefinition('operator', '≠', 'comparison', '≠', 'Not equal to'),
    new SymbolDefinition('operator', '<', 'comparison', '<', 'Less than'),
    new SymbolDefinition('operator', '>', 'comparison', '>', 'Greater than'),
    new SymbolDefinition('operator', '≤', 'comparison', '≤', 'Less than or equal'),
    new SymbolDefinition('operator', '≥', 'comparison', '≥', 'Greater than or equal'),

    // Trigonometry (including inverse trig)
    new SymbolDefinition('function', 'sin', 'trig', 'sin', 'Sine function'),
    new SymbolDefinition('function', 'cos', 'trig', 'cos', 'Cosine function'),
    new SymbolDefinition('function', 'tan', 'trig', 'tan', 'Tangent function'),
    new SymbolDefinition('function', 'csc', 'trig', 'csc', 'Cosecant function'),
    new SymbolDefinition('function', 'sec', 'trig', 'sec', 'Secant function'),
    new SymbolDefinition('function', 'cot', 'trig', 'cot', 'Cotangent function'),
    new SymbolDefinition('function', 'asin', 'trig', 'sin⁻¹', 'Inverse sine (arcsin)'),
    new SymbolDefinition('function', 'acos', 'trig', 'cos⁻¹', 'Inverse cosine (arccos)'),
    new SymbolDefinition('function', 'atan', 'trig', 'tan⁻¹', 'Inverse tangent (arctan)'),

    // Functions (sqrt, logarithms)
    new SymbolDefinition('function', '√', 'functions', '√', 'Square root'),
    new SymbolDefinition('function', 'ln', 'functions', 'ln', 'Natural logarithm (base e)'),
    new SymbolDefinition('function', 'log', 'functions', 'log', 'Logarithm base 10'),
    new SymbolDefinition('function', 'exp', 'functions', 'eˣ', 'Exponential function (e^x)'),
    new SymbolDefinition('function', 'abs', 'functions', '|x|', 'Absolute value'),

    // Brackets/Grouping - paired brackets
    new SymbolDefinition('bracket', '()', 'brackets', '( )', 'Parentheses - wrap expression'),
    new SymbolDefinition('bracket', '[]', 'brackets', '[ ]', 'Square brackets - wrap expression'),
    new SymbolDefinition('bracket', '{}', 'brackets', '{ }', 'Curly braces - wrap expression'),
];

// Export for use in other modules
window.NodeType = NodeType;
window.EquationNode = EquationNode;
window.SymbolDefinition = SymbolDefinition;
window.SYMBOL_DEFINITIONS = SYMBOL_DEFINITIONS;
