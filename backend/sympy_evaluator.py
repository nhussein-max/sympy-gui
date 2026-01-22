import sympy as sp
from typing import Dict, Any, Union, List, Optional
from models import EquationNode, NodeType, EvaluationResult, SolveResult, SolutionItem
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
            symbols_dict = {}
            for var in vars_found:
                symbols_dict[var] = sp.symbols(var)

            # Execute the SymPy code in a safe environment
            local_vars = {'symbols': sp.symbols, 'pi': sp.pi, 'E': sp.E, **sp.__dict__}
            local_vars.update(symbols_dict)

            # Execute the expression first (without substitutions)
            expr = eval(sympy_code, {"__builtins__": {}}, local_vars)

            # Build substitution dictionary and apply substitutions
            subs_dict = {}
            for var, value in variables.items():
                if var in symbols_dict:
                    try:
                        # Convert string values to appropriate numeric types
                        if isinstance(value, str):
                            if '.' in value or 'e' in value.lower():
                                subs_dict[symbols_dict[var]] = float(value)
                            else:
                                subs_dict[symbols_dict[var]] = int(value)
                        else:
                            subs_dict[symbols_dict[var]] = value
                    except (ValueError, TypeError):
                        raise ValueError(f"Invalid value for variable {var}: {value}")

            # Apply substitutions if any
            if subs_dict:
                expr = expr.subs(subs_dict)

            # Try to simplify/evaluate the result
            try:
                expr = sp.simplify(expr)
            except:
                pass

            # Convert to numerical value if all variables are defined
            if all(var in variables for var in vars_found):
                try:
                    # Check if result is numerical
                    if expr.is_number:
                        numerical_result = float(expr.evalf())
                        result = numerical_result
                    else:
                        result = str(expr)
                except:
                    result = str(expr)
            else:
                result = str(expr)

            # Generate LaTeX representation
            try:
                latex_result = sp.latex(expr)
            except:
                latex_result = None

            # Determine remaining variables (those not substituted)
            remaining_vars = [v for v in vars_found if v not in variables]

            return EvaluationResult(
                result=result,
                latex_result=latex_result,
                python_result=str(expr),
                variables=remaining_vars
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

    def _has_equality(self, equation: EquationNode) -> bool:
        """Check if equation contains an equality operator"""
        if equation.type == NodeType.OPERATOR and equation.value == '=':
            return True
        if equation.children:
            for child in equation.children:
                if self._has_equality(child):
                    return True
        return False

    def _solve_with_abs_handling(self, equation, target_symbols, solve_for_list):
        """
        Solve equation with special handling for Abs (absolute value).
        
        When an equation contains Abs(x), standard solve often fails.
        This method handles such cases by:
        1. Trying standard solve first
        2. If that fails and equation contains Abs, replacing Abs(var) with a temporary
           variable, solving, then generating +/- solutions.
        """
        # First, try standard solve
        try:
            if len(target_symbols) == 1:
                solutions = sp.solve(equation, target_symbols[0])
                if solutions:
                    if isinstance(solutions, dict):
                        return [solutions]
                    elif isinstance(solutions, list):
                        return [{solve_for_list[0]: sol} for sol in solutions]
                    else:
                        return [{solve_for_list[0]: solutions}]
                return []
            else:
                solutions = sp.solve(equation, target_symbols)
                if solutions:
                    if isinstance(solutions, dict):
                        return [solutions]
                    elif isinstance(solutions, list):
                        if len(solutions) > 0 and isinstance(solutions[0], tuple):
                            return [
                                {solve_for_list[i]: sol[i] for i in range(len(solve_for_list))}
                                for sol in solutions
                            ]
                        elif len(solutions) > 0 and not isinstance(solutions[0], dict):
                            return [{solve_for_list[i]: solutions[i] for i in range(len(solutions))}]
                    return solutions
                return []
        except Exception as e:
            error_msg = str(e)
            
            # Check if this is an Abs-related error and we can try alternative approach
            if 'Abs' in error_msg and len(target_symbols) == 1:
                return self._solve_abs_equation(equation, target_symbols[0], solve_for_list[0])
            
            # Re-raise the exception if we can't handle it
            raise

    def _solve_abs_equation(self, equation, target_symbol, var_name):
        """
        Solve an equation containing Abs(variable).
        
        Strategy: Replace Abs(var) with a temporary variable, solve,
        then generate both positive and negative solutions.
        """
        # Check if the equation contains Abs of our target variable
        abs_expr = sp.Abs(target_symbol)
        
        if not equation.has(abs_expr):
            # No Abs of our variable, can't help
            raise ValueError(f"Could not solve equation containing Abs")
        
        # Create a temporary positive variable to replace Abs(x)
        temp_var = sp.Symbol('_abs_temp', positive=True, real=True)
        
        # Replace Abs(x) with temp_var
        modified_eq = equation.replace(abs_expr, temp_var)
        
        # Solve for the temporary variable
        try:
            temp_solutions = sp.solve(modified_eq, temp_var)
        except Exception as e:
            raise ValueError(f"Could not solve equation: {str(e)}")
        
        if not temp_solutions:
            return []
        
        # For each solution of temp_var, generate x = solution and x = -solution
        solutions = []
        for sol in temp_solutions:
            # Abs(x) = sol means x = sol or x = -sol
            # But we only include real solutions (sol must be non-negative for Abs)
            try:
                # Check if solution is valid (should be non-negative since it's Abs value)
                if sol.is_real is not False:  # Could be True or None (unknown)
                    # Positive solution: x = sol
                    solutions.append({var_name: sol})
                    # Negative solution: x = -sol
                    neg_sol = -sol
                    # Avoid duplicates (when sol = 0)
                    if neg_sol != sol:
                        solutions.append({var_name: neg_sol})
            except:
                # If we can't determine, include both
                solutions.append({var_name: sol})
                neg_sol = -sol
                if neg_sol != sol:
                    solutions.append({var_name: neg_sol})
        
        return solutions

    def solve_equation(
        self, 
        equation: EquationNode, 
        solve_for: Optional[List[str]] = None,
        substitutions: Optional[Dict[str, Union[int, float, str]]] = None
    ) -> SolveResult:
        """
        Solve an equation for specified variable(s).
        
        Args:
            equation: The equation node (must contain an equality operator)
            solve_for: List of variables to solve for
            substitutions: Dictionary of variable values to substitute before solving
        
        Returns:
            SolveResult with solutions
        """
        try:
            from equation_parser import EquationParser
            parser = EquationParser()
            
            # Check for equality operator BEFORE parsing
            has_equality = self._has_equality(equation)
            
            sympy_code, vars_found = parser.parse_equation(equation)

            # Create symbols for all variables
            symbols_dict = {}
            for var in vars_found:
                symbols_dict[var] = sp.symbols(var)

            # Build the execution environment
            local_vars = {'symbols': sp.symbols, 'pi': sp.pi, 'E': sp.E, **sp.__dict__}
            local_vars.update(symbols_dict)

            # Parse the expression
            expr = eval(sympy_code, {"__builtins__": {}}, local_vars)
            
            # Store original equation representation
            original_str = str(expr)
            try:
                original_latex = sp.latex(expr)
            except:
                original_latex = None

            # If no equality, return error result
            if not has_equality:
                return SolveResult(
                    solved_for=[],
                    solutions=[],
                    has_solutions=False,
                    is_symbolic=False,
                    remaining_variables=list(vars_found),
                    all_variables=list(vars_found),
                    has_equality=False,
                    original_equation=original_str,
                    original_latex=original_latex,
                    message="Cannot solve: equation must contain an equality (=). This is an expression, not an equation."
                )

            # Apply substitutions if provided
            remaining_vars = list(vars_found)
            if substitutions:
                subs_dict = {}
                for var, value in substitutions.items():
                    if var in symbols_dict:
                        # Convert string values to appropriate types
                        if isinstance(value, str):
                            try:
                                if '.' in value or 'e' in value.lower():
                                    subs_dict[symbols_dict[var]] = float(value)
                                else:
                                    subs_dict[symbols_dict[var]] = int(value)
                            except (ValueError, TypeError):
                                # Try to parse as symbolic expression
                                subs_dict[symbols_dict[var]] = sp.sympify(value)
                        else:
                            subs_dict[symbols_dict[var]] = value
                        
                        # Remove from remaining variables
                        if var in remaining_vars:
                            remaining_vars.remove(var)
                
                if subs_dict:
                    expr = expr.subs(subs_dict)

            # Determine which variables to solve for
            if solve_for:
                # Validate all requested variables exist
                target_symbols = []
                for var in solve_for:
                    if var not in symbols_dict:
                        raise ValueError(f"Variable '{var}' not found in equation. Available: {', '.join(vars_found)}")
                    target_symbols.append(symbols_dict[var])
                    if var in remaining_vars:
                        remaining_vars.remove(var)
                solve_for_list = list(solve_for)
            elif len(remaining_vars) == 0:
                # No variables left after substitution
                raise ValueError("No variables left to solve for after substitutions")
            else:
                # Solve for all remaining variables
                solve_for_list = list(remaining_vars)
                target_symbols = [symbols_dict[var] for var in solve_for_list]
                remaining_vars = []

            # The expression should be an Equality
            if isinstance(expr, sp.Equality):
                equation_to_solve = expr
            else:
                raise ValueError("Equation must contain an equality operator")

            # Solve the equation
            try:
                solutions = self._solve_with_abs_handling(equation_to_solve, target_symbols, solve_for_list)
            except Exception as solve_error:
                # Try solveset as fallback for single variable
                if len(target_symbols) == 1:
                    try:
                        solution_set = sp.solveset(equation_to_solve, target_symbols[0])
                        if isinstance(solution_set, sp.FiniteSet):
                            solutions = [{solve_for_list[0]: sol} for sol in solution_set]
                        elif solution_set == sp.EmptySet:
                            solutions = []
                        elif solution_set == sp.S.Reals or solution_set == sp.S.Complexes:
                            return SolveResult(
                                solved_for=solve_for_list,
                                solutions=[],
                                has_solutions=True,
                                is_symbolic=False,
                                remaining_variables=remaining_vars,
                                all_variables=list(vars_found),
                                has_equality=True,
                                original_equation=original_str,
                                original_latex=original_latex,
                                message="Infinite solutions: all real/complex numbers satisfy this equation"
                            )
                        else:
                            solutions = [{solve_for_list[0]: solution_set}]
                    except:
                        raise ValueError(f"Could not solve equation: {str(solve_error)}")
                else:
                    raise ValueError(f"Could not solve equation: {str(solve_error)}")

            # Process solutions
            solution_items = []
            is_symbolic = len(remaining_vars) > 0

            if not solutions:
                return SolveResult(
                    solved_for=solve_for_list,
                    solutions=[],
                    has_solutions=False,
                    is_symbolic=is_symbolic,
                    remaining_variables=remaining_vars,
                    all_variables=list(vars_found),
                    has_equality=True,
                    original_equation=original_str,
                    original_latex=original_latex,
                    message="No solutions found"
                )

            for sol_dict in solutions:
                values = {}
                latex_values = {}
                numerical_values = {}
                
                for var_name, sol in sol_dict.items():
                    var_name_str = str(var_name) if not isinstance(var_name, str) else var_name
                    sol_str = str(sol)
                    values[var_name_str] = sol_str
                    
                    # Get LaTeX representation
                    try:
                        latex_values[var_name_str] = sp.latex(sol)
                    except:
                        latex_values[var_name_str] = sol_str

                    # Try to get numerical approximation
                    if not is_symbolic:
                        try:
                            numerical_val = complex(sol.evalf())
                            if numerical_val.imag == 0:
                                numerical_values[var_name_str] = float(numerical_val.real)
                            else:
                                # Complex number - update string representation
                                values[var_name_str] = str(sol.evalf())
                        except:
                            pass

                    # Check if solution contains remaining variables
                    try:
                        sol_symbols = sol.free_symbols
                        if sol_symbols:
                            is_symbolic = True
                            for sym in sol_symbols:
                                sym_name = str(sym)
                                if sym_name not in remaining_vars and sym_name not in solve_for_list:
                                    remaining_vars.append(sym_name)
                    except:
                        pass

                solution_items.append(SolutionItem(
                    values=values,
                    latex_values=latex_values if latex_values else None,
                    numerical_values=numerical_values if numerical_values else None
                ))

            return SolveResult(
                solved_for=solve_for_list,
                solutions=solution_items,
                has_solutions=True,
                is_symbolic=is_symbolic,
                remaining_variables=remaining_vars,
                all_variables=list(vars_found),
                has_equality=True,
                original_equation=original_str,
                original_latex=original_latex,
                message=f"Found {len(solution_items)} solution(s)"
            )

        except ValueError:
            raise
        except Exception as e:
            raise ValueError(f"Solve error: {str(e)}")
