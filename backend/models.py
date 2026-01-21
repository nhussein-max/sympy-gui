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
