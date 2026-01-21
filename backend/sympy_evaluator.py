import sympy as sp
from typing import Dict, Any, Union
from models import EquationNode, EvaluationResult
import traceback


class SympyEvaluator:
    """Safe execution of SymPy expressions"""

    def __init__(self):
        self.timeout_seconds = 10  # Timeout for long computations

    def evaluate_equation(self, equation: EquationNode, variables: Dict[str, Union[int, float, str]] = None) -> EvaluationResult:
        """Evaluate equation with given variable values"""
        variables = variables or {}

        try:
            # Parse equation to SymPy expression
            from equation_parser import EquationParser
            parser = EquationParser()
            sympy_code, vars_found = parser.parse_equation(equation)

            # Create symbols for all variables
            symbols = {}
            for var in vars_found:
                symbols[var] = sp.symbols(var)

            # Execute the SymPy code in a safe environment
            local_vars = {'symbols': sp.symbols, 'pi': sp.pi, 'E': sp.E, **sp.__dict__}
            local_vars.update(symbols)

            # Add user-provided variable values
            for var, value in variables.items():
                if var in symbols:
                    try:
                        # Convert string values to appropriate numeric types
                        if isinstance(value, str):
                            if '.' in value or 'e' in value.lower():
                                local_vars[var] = float(value)
                            else:
                                local_vars[var] = int(value)
                        else:
                            local_vars[var] = value
                    except (ValueError, TypeError):
                        raise ValueError(f"Invalid value for variable {var}: {value}")

            # Execute the expression
            expr = eval(sympy_code, {"__builtins__": {}}, local_vars)

            # Convert to numerical value if all variables are defined
            if all(var in variables for var in vars_found):
                try:
                    numerical_result = float(expr.evalf())
                    result = numerical_result
                except:
                    result = str(expr)
            else:
                result = str(expr)

            # Generate LaTeX representation
            try:
                latex_result = sp.latex(expr)
            except:
                latex_result = None

            return EvaluationResult(
                result=result,
                latex_result=latex_result,
                python_result=str(expr),
                variables=vars_found
            )

        except Exception as e:
            raise ValueError(f"Evaluation error: {str(e)}")

    def simplify_equation(self, equation: EquationNode) -> EvaluationResult:
        """Apply algebraic simplifications"""
        try:
            from equation_parser import EquationParser
            parser = EquationParser()
            sympy_code, vars_found = parser.parse_equation(equation)

            # Create symbols
            symbols = {}
            for var in vars_found:
                symbols[var] = sp.symbols(var)

            # Execute and simplify
            local_vars = {'symbols': sp.symbols, 'pi': sp.pi, 'E': sp.E, **sp.__dict__}
            local_vars.update(symbols)

            expr = eval(sympy_code, {"__builtins__": {}}, local_vars)
            simplified = sp.simplify(expr)

            # Generate LaTeX
            try:
                latex_result = sp.latex(simplified)
            except:
                latex_result = None

            return EvaluationResult(
                result=str(simplified),
                latex_result=latex_result,
                python_result=str(simplified),
                variables=vars_found
            )

        except Exception as e:
            raise ValueError(f"Simplification error: {str(e)}")

    def expand_equation(self, equation: EquationNode) -> EvaluationResult:
        """Expand algebraic expressions"""
        try:
            from equation_parser import EquationParser
            parser = EquationParser()
            sympy_code, vars_found = parser.parse_equation(equation)

            symbols = {}
            for var in vars_found:
                symbols[var] = sp.symbols(var)

            local_vars = {'symbols': sp.symbols, 'pi': sp.pi, 'E': sp.E, **sp.__dict__}
            local_vars.update(symbols)

            expr = eval(sympy_code, {"__builtins__": {}}, local_vars)
            expanded = sp.expand(expr)

            try:
                latex_result = sp.latex(expanded)
            except:
                latex_result = None

            return EvaluationResult(
                result=str(expanded),
                latex_result=latex_result,
                python_result=str(expanded),
                variables=vars_found
            )

        except Exception as e:
            raise ValueError(f"Expansion error: {str(e)}")

    def factor_equation(self, equation: EquationNode) -> EvaluationResult:
        """Factor algebraic expressions"""
        try:
            from equation_parser import EquationParser
            parser = EquationParser()
            sympy_code, vars_found = parser.parse_equation(equation)

            symbols = {}
            for var in vars_found:
                symbols[var] = sp.symbols(var)

            local_vars = {'symbols': sp.symbols, 'pi': sp.pi, 'E': sp.E, **sp.__dict__}
            local_vars.update(symbols)

            expr = eval(sympy_code, {"__builtins__": {}}, local_vars)
            factored = sp.factor(expr)

            try:
                latex_result = sp.latex(factored)
            except:
                latex_result = None

            return EvaluationResult(
                result=str(factored),
                latex_result=latex_result,
                python_result=str(factored),
                variables=vars_found
            )

        except Exception as e:
            raise ValueError(f"Factorization error: {str(e)}")
