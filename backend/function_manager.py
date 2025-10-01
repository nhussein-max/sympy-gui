from typing import Dict, List, Any
from models import EquationNode, FunctionDefinition
import re


class FunctionManager:
    """Manages user-defined functions"""

    def __init__(self):
        self.functions: Dict[str, FunctionDefinition] = {}

    def add_function(self, name: str, arguments: List[str], expression: EquationNode):
        """Add a user-defined function"""
        # Validate function name
        if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', name):
            raise ValueError(f"Invalid function name: {name}")

        # Validate arguments
        for arg in arguments:
            if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', arg):
                raise ValueError(f"Invalid argument name: {arg}")

        # Check for duplicate arguments
        if len(arguments) != len(set(arguments)):
            raise ValueError("Duplicate argument names")

        # Create function definition
        func_def = FunctionDefinition(
            name=name,
            arguments=arguments,
            expression=expression
        )

        self.functions[name] = func_def

    def remove_function(self, name: str):
        """Remove a user-defined function"""
        if name not in self.functions:
            raise ValueError(f"Function {name} not found")
        del self.functions[name]

    def get_function(self, name: str) -> FunctionDefinition:
        """Get a function definition"""
        if name not in self.functions:
            raise ValueError(f"Function {name} not found")
        return self.functions[name]

    def list_functions(self) -> List[Dict[str, Any]]:
        """List all available functions"""
        return [
            {
                "name": name,
                "arguments": func.arguments,
                "description": f"User-defined function with {len(func.arguments)} arguments"
            }
            for name, func in self.functions.items()
        ]

    def is_user_defined(self, name: str) -> bool:
        """Check if a function is user-defined"""
        return name in self.functions

    def get_function_arguments(self, name: str) -> List[str]:
        """Get function arguments"""
        func = self.get_function(name)
        return func.arguments

    def get_function_expression(self, name: str) -> EquationNode:
        """Get function expression"""
        func = self.get_function(name)
        return func.expression
