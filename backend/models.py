from pydantic import BaseModel
from typing import List, Dict, Any, Optional, Union
from enum import Enum


class NodeType(str, Enum):
    SYMBOL = "symbol"
    OPERATOR = "operator"
    FUNCTION = "function"
    GROUP = "group"


class EquationNode(BaseModel):
    type: NodeType
    value: str
    children: Optional[List['EquationNode']] = None
    isPlaceholder: Optional[bool] = False
    placeholderId: Optional[str] = None
    nodeId: Optional[str] = None


class EquationRequest(BaseModel):
    equation: EquationNode


class EvaluateRequest(BaseModel):
    equation: EquationNode
    variables: Optional[Dict[str, Union[int, float, str]]] = None


class FunctionDefinition(BaseModel):
    name: str
    arguments: List[str]
    expression: EquationNode


class ApiResponse(BaseModel):
    success: bool
    data: Optional[Any] = None
    error: Optional[str] = None


class ValidationResponse(BaseModel):
    valid: bool
    errors: Optional[List[str]] = None


class SympyCodeResponse(BaseModel):
    code: str
    variables: List[str]


class EvaluationResult(BaseModel):
    result: Any
    latex_result: Optional[str] = None
    python_result: Optional[str] = None
    variables: Optional[List[str]] = None


class SolveRequest(BaseModel):
    """Request model for solving equations"""
    equation: EquationNode
    solve_for: Optional[List[str]] = None  # Variables to solve for (list of variable names)
    substitutions: Optional[Dict[str, Union[int, float, str]]] = None  # Values to substitute for other variables


class SolutionItem(BaseModel):
    """A single solution (can be a dict for multiple variables)"""
    values: Dict[str, str]  # Variable name -> string representation of value
    latex_values: Optional[Dict[str, str]] = None  # Variable name -> LaTeX representation
    numerical_values: Optional[Dict[str, float]] = None  # Variable name -> numerical approximation


class SolveResult(BaseModel):
    """Result of solving an equation"""
    solved_for: List[str]  # The variables that were solved for
    solutions: List[SolutionItem]  # List of solutions
    has_solutions: bool  # Whether solutions were found
    is_symbolic: bool  # Whether solution is in terms of other variables
    remaining_variables: List[str]  # Variables still in the solution (if symbolic)
    all_variables: List[str]  # All variables found in the equation
    has_equality: bool  # Whether the equation contains an equality
    original_equation: Optional[str] = None  # String representation of original equation
    original_latex: Optional[str] = None  # LaTeX of original equation
    message: Optional[str] = None  # Additional message (e.g., "infinite solutions")
