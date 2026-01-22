import re
from typing import List, Tuple, Set
from models import EquationNode, NodeType, ValidationResponse


class EquationParser:
    """Converts visual equation structures to SymPy Python code"""

    def __init__(self):
        self.operators = {
            '+': ' + ',
            '-': ' - ',
            '*': '*',
            '/': '/',
            '^': '**',
            '≠': ' != ',
            '<': ' < ',
            '>': ' > ',
            '≤': ' <= ',
            '≥': ' >= '
        }
        
        # Relational operators that need special handling (use SymPy Eq, etc.)
        self.relational_operators = {
            '=': 'Eq'
        }

        self.functions = {
            'sin': 'sin',
            'cos': 'cos',
            'tan': 'tan',
            'csc': 'csc',
            'sec': 'sec',
            'cot': 'cot',
            'asin': 'asin',
            'acos': 'acos',
            'atan': 'atan',
            'sqrt': 'sqrt',
            'exp': 'exp',
            'ln': 'log',
            'log': 'log',
            'abs': 'Abs'
        }

        self.constants = {
            'π': 'pi',
            'e': 'E'
        }

    def has_placeholders(self, equation: EquationNode) -> bool:
        """Check if equation contains any placeholders"""
        if equation.isPlaceholder or equation.value in ['□', '?']:
            return True
        if equation.children:
            for child in equation.children:
                if self.has_placeholders(child):
                    return True
        return False

    def parse_equation(self, equation: EquationNode) -> Tuple[str, List[str]]:
        """Convert equation tree to SymPy code and extract variables"""
        # Check for placeholders
        if self.has_placeholders(equation):
            raise ValueError("Equation contains unfilled placeholders. Please fill all placeholders (□) before evaluating.")
        
        variables = set()
        code = self._parse_node(equation, variables)
        return code, sorted(list(variables))

    def validate_equation(self, equation: EquationNode) -> ValidationResponse:
        """Validate equation syntax"""
        errors = []

        try:
            # Check for placeholders
            if self.has_placeholders(equation):
                errors.append("Equation contains unfilled placeholders")

            # Check for basic structural validity
            if equation.type not in [NodeType.SYMBOL, NodeType.OPERATOR, NodeType.FUNCTION, NodeType.GROUP]:
                errors.append("Invalid node type")

            # Check operator nodes have correct number of children
            if equation.type == NodeType.OPERATOR:
                if equation.value in ['+', '-', '*', '/', '^', '=', '≠', '<', '>', '≤', '≥']:
                    if len(equation.children or []) != 2:
                        errors.append(f"Binary operator {equation.value} must have exactly 2 children")
                elif equation.value == '-':  # Unary minus
                    if len(equation.children or []) != 1:
                        errors.append("Unary minus must have exactly 1 child")

            # Check function nodes have correct number of children
            elif equation.type == NodeType.FUNCTION:
                if equation.value in self.functions:
                    if len(equation.children or []) != 1:
                        errors.append(f"Function {equation.value} must have exactly 1 child")
                else:
                    # User-defined function - check function manager
                    pass  # Will be handled by function_manager

            # Check group nodes have correct number of children
            elif equation.type == NodeType.GROUP:
                if len(equation.children or []) != 1:
                    errors.append("Group must have exactly 1 child")

            # Recursively validate children
            if equation.children:
                for child in equation.children:
                    child_validation = self.validate_equation(child)
                    errors.extend(child_validation.errors or [])

        except Exception as e:
            errors.append(f"Validation error: {str(e)}")

        return ValidationResponse(valid=len(errors) == 0, errors=errors if errors else None)

    def _parse_node(self, node: EquationNode, variables: Set[str]) -> str:
        """Recursively parse equation node to SymPy code"""
        # Check for placeholder
        if node.isPlaceholder or node.value in ['□', '?']:
            raise ValueError("Cannot parse placeholder node")
            
        if node.type == NodeType.SYMBOL:
            return self._parse_symbol(node.value, variables)
        elif node.type == NodeType.OPERATOR:
            return self._parse_operator(node, variables)
        elif node.type == NodeType.FUNCTION:
            return self._parse_function(node, variables)
        elif node.type == NodeType.GROUP:
            return self._parse_group(node, variables)
        else:
            raise ValueError(f"Unknown node type: {node.type}")

    def _parse_symbol(self, value: str, variables: Set[str]) -> str:
        """Parse symbol node"""
        # Handle numbers
        if re.match(r'^-?\d+(\.\d+)?$', value):
            return value

        # Handle constants
        if value in self.constants:
            return self.constants[value]

        # Handle variables (single letters)
        if re.match(r'^[a-zA-Z]$', value):
            variables.add(value)
            return f"symbols('{value}')"

        # Handle multi-character symbols (treat as variables)
        if re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', value):
            variables.add(value)
            return f"symbols('{value}')"

        raise ValueError(f"Invalid symbol: {value}")

    def _parse_operator(self, node: EquationNode, variables: Set[str]) -> str:
        """Parse operator node"""
        if not node.children or len(node.children) < 1:
            raise ValueError(f"Operator {node.value} has no children")

        # Handle relational operators specially (use SymPy Eq, etc.)
        if node.value in self.relational_operators:
            if len(node.children) != 2:
                raise ValueError(f"Relational operator {node.value} must have exactly 2 children")
            
            left_code = self._parse_node(node.children[0], variables)
            right_code = self._parse_node(node.children[1], variables)
            rel_func = self.relational_operators[node.value]
            return f"{rel_func}({left_code}, {right_code})"

        if node.value in self.operators:
            op = self.operators[node.value]

            if len(node.children) == 1:
                # Unary operator
                child_code = self._parse_node(node.children[0], variables)
                if node.value == '-':
                    return f"-({child_code})"
                else:
                    return f"{op}({child_code})"
            elif len(node.children) == 2:
                # Binary operator
                left_code = self._parse_node(node.children[0], variables)
                right_code = self._parse_node(node.children[1], variables)

                if node.value == '^':
                    return f"Pow({left_code}, {right_code})"
                elif node.value == '/':
                    return f"({left_code})/({right_code})"
                else:
                    return f"({left_code}){op}({right_code})"
            else:
                raise ValueError(f"Operator {node.value} has invalid number of children: {len(node.children)}")
        else:
            raise ValueError(f"Unknown operator: {node.value}")

    def _parse_function(self, node: EquationNode, variables: Set[str]) -> str:
        """Parse function node"""
        if not node.children or len(node.children) != 1:
            raise ValueError(f"Function {node.value} must have exactly one child")

        arg_code = self._parse_node(node.children[0], variables)

        if node.value in self.functions:
            func_name = self.functions[node.value]
            if node.value == 'sqrt':
                return f"sqrt({arg_code})"
            elif node.value in ['ln', 'log']:
                return f"log({arg_code})"
            elif node.value == 'abs':
                return f"Abs({arg_code})"
            elif node.value in ['asin', 'acos', 'atan']:
                return f"{func_name}({arg_code})"
            else:
                return f"{func_name}({arg_code})"
        else:
            # Assume user-defined function
            return f"{node.value}({arg_code})"

    def _parse_group(self, node: EquationNode, variables: Set[str]) -> str:
        """Parse group node (parentheses/brackets)"""
        if not node.children or len(node.children) != 1:
            raise ValueError("Group must have exactly one child")

        # Groups are just for visual grouping, wrap content in parentheses
        content_code = self._parse_node(node.children[0], variables)
        return f"({content_code})"
