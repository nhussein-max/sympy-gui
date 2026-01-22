from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn
from typing import Dict, Any

from models import (
    EquationRequest, EvaluateRequest, FunctionDefinition,
    ApiResponse, ValidationResponse, SympyCodeResponse, EvaluationResult,
    SolveRequest
)
from equation_parser import EquationParser
from sympy_evaluator import SympyEvaluator
from function_manager import FunctionManager

app = FastAPI(title="SymPy Equation GUI API", version="1.0.0")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize components
parser = EquationParser()
evaluator = SympyEvaluator()
function_manager = FunctionManager()


@app.get("/")
async def root():
    return {"message": "SymPy Equation GUI API", "version": "1.0.0"}


@app.post("/api/equations/convert", response_model=ApiResponse)
async def convert_equation(request: EquationRequest):
    """Convert visual equation structure to SymPy Python code"""
    try:
        sympy_code, variables = parser.parse_equation(request.equation)
        response_data = SympyCodeResponse(code=sympy_code, variables=variables)
        return ApiResponse(success=True, data=response_data.dict())
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.post("/api/equations/evaluate", response_model=ApiResponse)
async def evaluate_equation(request: EvaluateRequest):
    """Execute SymPy code with given parameters"""
    try:
        result = evaluator.evaluate_equation(request.equation, request.variables or {})
        return ApiResponse(success=True, data=result.dict())
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.post("/api/equations/simplify", response_model=ApiResponse)
async def simplify_equation(request: EquationRequest):
    """Apply algebraic simplifications to the equation"""
    try:
        result = evaluator.simplify_equation(request.equation)
        return ApiResponse(success=True, data=result.dict())
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.post("/api/equations/validate", response_model=ApiResponse)
async def validate_equation(request: EquationRequest):
    """Check equation syntax validity"""
    try:
        validation = parser.validate_equation(request.equation)
        return ApiResponse(success=True, data=validation.dict())
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.post("/api/equations/solve", response_model=ApiResponse)
async def solve_equation(request: SolveRequest):
    """
    Solve an equation for specified variable(s).
    
    - Equation MUST contain an equality (=) operator.
    - Specify `solve_for` as a list of variable names to solve for.
    - If not specified, solves for all variables in the equation.
    - Use `substitutions` to provide values for other variables before solving.
    """
    try:
        result = evaluator.solve_equation(
            request.equation, 
            request.solve_for, 
            request.substitutions
        )
        return ApiResponse(success=True, data=result.dict())
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.post("/api/functions/define", response_model=ApiResponse)
async def define_function(request: FunctionDefinition):
    """Create a user-defined function"""
    try:
        function_manager.add_function(request.name, request.arguments, request.expression)
        return ApiResponse(success=True, data={"message": f"Function {request.name} defined successfully"})
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.get("/api/functions/list", response_model=ApiResponse)
async def list_functions():
    """Get available functions"""
    try:
        functions = function_manager.list_functions()
        return ApiResponse(success=True, data=functions)
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


@app.delete("/api/functions/{name}", response_model=ApiResponse)
async def delete_function(name: str):
    """Delete a user-defined function"""
    try:
        function_manager.remove_function(name)
        return ApiResponse(success=True, data={"message": f"Function {name} deleted successfully"})
    except Exception as e:
        return ApiResponse(success=False, error=str(e))


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
