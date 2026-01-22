/**
 * Main application logic for SymPy Equation GUI
 */

class SymPyApp {
    constructor() {
        this.currentEquation = null;
        this.variables = new Set();
        this.results = {};
        this.connectionStatusElement = null;
        this.savedEquations = [];  // Array of saved equations

        this.init();
    }

    init() {
        this.createConnectionStatusIndicator();
        this.attachEventListeners();
        this.testApiConnection();
        this.loadSavedEquationsFromStorage();
    }

    createConnectionStatusIndicator() {
        // Create a persistent connection status indicator
        const indicator = document.createElement('div');
        indicator.id = 'connection-status';
        indicator.className = 'connection-status connecting';
        indicator.innerHTML = `
            <span class="status-dot"></span>
            <span class="status-text">Connecting to backend...</span>
        `;
        document.body.appendChild(indicator);
        this.connectionStatusElement = indicator;
    }

    updateConnectionStatus(status, message) {
        if (!this.connectionStatusElement) return;
        
        this.connectionStatusElement.className = `connection-status ${status}`;
        this.connectionStatusElement.querySelector('.status-text').textContent = message;
        
        // Auto-hide on success after 3 seconds
        if (status === 'connected') {
            setTimeout(() => {
                this.connectionStatusElement.classList.add('fade-out');
            }, 3000);
        }
    }

    attachEventListeners() {
        // Canvas toolbar buttons
        document.getElementById('clear-canvas')?.addEventListener('click', () => this.clearCanvas());
        document.getElementById('undo')?.addEventListener('click', () => this.undo());
        document.getElementById('redo')?.addEventListener('click', () => this.redo());
        document.getElementById('generate-code')?.addEventListener('click', () => this.showCodeModal());
        
        // Save equation button
        document.getElementById('save-equation')?.addEventListener('click', () => this.saveCurrentEquation());

        // Tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => this.switchToTab(btn.dataset.tab));
        });

        // Tab action buttons
        document.getElementById('run-evaluate')?.addEventListener('click', () => this.evaluateEquation());
        document.getElementById('run-simplify')?.addEventListener('click', () => this.simplifyEquation());
        document.getElementById('run-solve')?.addEventListener('click', () => this.solveEquation());

        // Code modal buttons
        document.getElementById('code-modal-close')?.addEventListener('click', () => this.hideCodeModal());
        document.getElementById('copy-code')?.addEventListener('click', () => this.copyCodeToClipboard());
        document.getElementById('download-code')?.addEventListener('click', () => this.downloadCode());
        
        // Close modal when clicking outside
        document.getElementById('code-modal')?.addEventListener('click', (e) => {
            if (e.target.id === 'code-modal') {
                this.hideCodeModal();
            }
        });

        // Help modal - with direct binding
        const helpBtn = document.getElementById('help-btn');
        const helpModal = document.getElementById('help-modal');
        const helpModalClose = document.getElementById('help-modal-close');
        
        if (helpBtn) {
            helpBtn.onclick = () => this.showHelpModal();
        }
        if (helpModalClose) {
            helpModalClose.onclick = () => this.hideHelpModal();
        }
        if (helpModal) {
            helpModal.onclick = (e) => {
                if (e.target === helpModal) {
                    this.hideHelpModal();
                }
            };
        }

        // Solution modal - with direct binding
        const solutionModal = document.getElementById('solution-modal');
        const solutionModalClose = document.getElementById('solution-modal-close');
        
        if (solutionModalClose) {
            solutionModalClose.onclick = () => this.hideSolutionModal();
        }
        if (solutionModal) {
            solutionModal.onclick = (e) => {
                if (e.target === solutionModal) {
                    this.hideSolutionModal();
                }
            };
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    }

    /**
     * Show a modal by ID
     */
    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('hidden');
            modal.style.display = 'flex';
        }
    }

    /**
     * Hide a modal by ID
     */
    hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('hidden');
            modal.style.display = 'none';
        }
    }

    /**
     * Show help modal
     */
    showHelpModal() {
        this.showModal('help-modal');
    }

    /**
     * Hide help modal
     */
    hideHelpModal() {
        this.hideModal('help-modal');
    }

    /**
     * Show solution details in modal
     */
    showSolutionModal(solutionHtml, title = 'Solution Details') {
        const modal = document.getElementById('solution-modal');
        const body = document.getElementById('solution-modal-body');
        const header = modal?.querySelector('.modal-header h3');
        
        if (body) {
            body.innerHTML = `<div class="solution-full">${solutionHtml}</div>`;
        }
        if (header) {
            header.textContent = title;
        }
        
        this.showModal('solution-modal');
        
        // Trigger MathJax rendering
        if (window.MathJax && body) {
            window.MathJax.typesetPromise([body]).catch(err => {
                console.error('MathJax rendering error:', err);
            });
        }
    }

    /**
     * Hide solution modal
     */
    hideSolutionModal() {
        this.hideModal('solution-modal');
    }

    /**
     * Switch to a results tab
     */
    switchToTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        
        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === `tab-${tabName}`);
        });
        
        // Prepare the tab content
        this.prepareTab(tabName);
    }

    /**
     * Prepare tab content based on current equation
     */
    async prepareTab(tabName) {
        if (!equationCanvas || equationCanvas.isEmpty()) {
            return;
        }

        const equation = equationCanvas.getEquation();
        if (!equation) return;

        // Check connection
        if (!api.getConnectionStatus()) {
            this.showStatus('Not connected to backend. Please wait for connection.', 'error');
            return;
        }

        try {
            // Get variables from the equation
            const response = await api.convertEquation(equation.toJSON());
            
            if (response.success && response.data.variables) {
                const variables = response.data.variables;
                this.currentVariables = variables;

                if (tabName === 'evaluate') {
                    this.prepareEvaluateTab(variables);
                } else if (tabName === 'solve') {
                    // Check if equation has equality by trying to solve
                    await this.prepareSolveTab(equation, variables);
                }
            }
        } catch (error) {
            console.error('Error preparing tab:', error);
        }
    }

    /**
     * Prepare the Evaluate tab
     */
    prepareEvaluateTab(variables) {
        const container = document.getElementById('variable-inputs');
        container.innerHTML = '';

        if (!variables || variables.length === 0) {
            container.innerHTML = '<p class="hint-text">No variables in expression</p>';
            return;
        }

        variables.forEach(variable => {
            const inputDiv = document.createElement('div');
            inputDiv.className = 'variable-input-item';

            const label = document.createElement('label');
            label.textContent = variable + ' =';

            const input = document.createElement('input');
            input.type = 'text';
            input.dataset.variable = variable;
            input.placeholder = `Value for ${variable}`;

            inputDiv.appendChild(label);
            inputDiv.appendChild(input);
            container.appendChild(inputDiv);
        });
    }

    /**
     * Prepare the Solve tab
     */
    async prepareSolveTab(equation, variables) {
        const noEqualityWarning = document.getElementById('solve-no-equality');
        const solveOptions = document.getElementById('solve-options');
        const checkboxContainer = document.getElementById('solve-for-checkboxes');
        const substitutionContainer = document.getElementById('substitution-inputs');
        
        // Check if equation has equality by trying to solve
        try {
            const response = await api.solveEquation(equation.toJSON(), [], {});
            
            if (response.success && response.data) {
                const hasEquality = response.data.has_equality;
                
                if (!hasEquality) {
                    noEqualityWarning.style.display = 'flex';
                    solveOptions.style.display = 'none';
                    return;
                }
                
                noEqualityWarning.style.display = 'none';
                solveOptions.style.display = 'block';
                
                // Build checkboxes for variables to solve for
                checkboxContainer.innerHTML = '';
                variables.forEach(variable => {
                    const checkboxDiv = document.createElement('div');
                    checkboxDiv.className = 'checkbox-item';
                    
                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.id = `solve-for-${variable}`;
                    checkbox.value = variable;
                    checkbox.checked = true; // Default to solving for all
                    checkbox.addEventListener('change', () => this.updateSolveSubstitutions());
                    
                    const label = document.createElement('label');
                    label.htmlFor = `solve-for-${variable}`;
                    label.textContent = variable;
                    
                    // Make the entire container clickable
                    checkboxDiv.addEventListener('click', (e) => {
                        if (e.target !== checkbox) {
                            checkbox.checked = !checkbox.checked;
                            checkbox.dispatchEvent(new Event('change'));
                        }
                    });
                    
                    checkboxDiv.appendChild(checkbox);
                    checkboxDiv.appendChild(label);
                    checkboxContainer.appendChild(checkboxDiv);
                });
                
                this.updateSolveSubstitutions();
            }
        } catch (error) {
            console.error('Error checking equation:', error);
            noEqualityWarning.style.display = 'flex';
            solveOptions.style.display = 'none';
        }
    }

    /**
     * Update substitution inputs based on which variables are selected for solving
     */
    updateSolveSubstitutions() {
        const container = document.getElementById('substitution-inputs');
        container.innerHTML = '';
        
        if (!this.currentVariables) return;
        
        // Get variables that are checked for solving
        const solvingFor = [];
        document.querySelectorAll('#solve-for-checkboxes input[type="checkbox"]:checked').forEach(cb => {
            solvingFor.push(cb.value);
        });
        
        // Variables not being solved for can have substitutions
        const canSubstitute = this.currentVariables.filter(v => !solvingFor.includes(v));
        
        if (canSubstitute.length === 0) {
            container.innerHTML = '<p class="hint-text">No other variables to substitute</p>';
            return;
        }
        
        canSubstitute.forEach(variable => {
            const inputDiv = document.createElement('div');
            inputDiv.className = 'substitution-input-item';

            const label = document.createElement('label');
            label.textContent = variable + ' =';

            const input = document.createElement('input');
            input.type = 'text';
            input.dataset.variable = variable;
            input.placeholder = `Value (optional)`;
            input.className = 'substitution-input';

            inputDiv.appendChild(label);
            inputDiv.appendChild(input);
            container.appendChild(inputDiv);
        });
    }

    async testApiConnection() {
        this.updateConnectionStatus('connecting', 'Connecting to backend...');
        
        await api.testConnectionWithRetry(
            // On success
            () => {
                console.log('API connection successful');
                this.updateConnectionStatus('connected', 'Connected to backend');
            },
            // On fail
            (error) => {
                console.error('API connection failed after retries:', error);
                this.updateConnectionStatus('disconnected', 'Backend unavailable - Click to retry');
                
                // Add click handler to retry
                this.connectionStatusElement.onclick = () => {
                    this.connectionStatusElement.onclick = null;
                    this.testApiConnection();
                };
            },
            // On retry
            (attempt, maxRetries, delay) => {
                console.log(`Connection attempt ${attempt}/${maxRetries}, retrying in ${delay}ms...`);
                this.updateConnectionStatus('connecting', `Connecting... (attempt ${attempt}/${maxRetries})`);
            }
        );
    }

    clearCanvas() {
        if (equationCanvas) {
            equationCanvas.clear();
            this.clearResults();
        }
    }

    undo() {
        if (equationCanvas && equationCanvas.canUndo()) {
            equationCanvas.undo();
            this.updateUI();
        }
    }

    redo() {
        if (equationCanvas && equationCanvas.canRedo()) {
            equationCanvas.redo();
            this.updateUI();
        }
    }

    async evaluateEquation() {
        if (!equationCanvas || equationCanvas.isEmpty()) {
            this.showStatus('No equation to evaluate', 'error');
            return;
        }

        // Check connection first
        if (!api.getConnectionStatus()) {
            this.showStatus('Not connected to backend. Please wait for connection.', 'error');
            return;
        }

        const equation = equationCanvas.getEquation();
        if (!equation) return;

        const resultContainer = document.getElementById('evaluate-result');

        try {
            // Show loading
            mathRenderer.showLoading(resultContainer, 'Evaluating...');

            // Get variable values from the evaluate tab inputs
            const variables = this.getEvaluateVariables();

            // Send to backend
            const response = await api.evaluateEquation(equation.toJSON(), variables);

            if (response.success) {
                const result = response.data;
                this.results.evaluation = result;

                // Render result
                this.renderEvaluateResult(resultContainer, result);
                this.showStatus('Equation evaluated successfully', 'success');

            } else {
                throw new Error(response.error || 'Evaluation failed');
            }

        } catch (error) {
            console.error('Evaluation error:', error);
            mathRenderer.showError(resultContainer, error.message);
            this.showStatus('Evaluation failed: ' + error.message, 'error');
        }
    }

    /**
     * Get variable values from the evaluate tab inputs
     */
    getEvaluateVariables() {
        const inputs = document.querySelectorAll('#variable-inputs input');
        const variables = {};

        inputs.forEach(input => {
            const varName = input.dataset.variable;
            const value = input.value.trim();

            if (value) {
                const numValue = parseFloat(value);
                variables[varName] = isNaN(numValue) ? value : numValue;
            }
        });

        return variables;
    }

    /**
     * Render evaluation result
     */
    renderEvaluateResult(container, result) {
        container.innerHTML = '';
        
        const resultDiv = document.createElement('div');
        resultDiv.className = 'result-content';
        
        // Show the result label
        let labelText = 'Result:';
        if (result.variables && result.variables.length > 0) {
            labelText = 'Simplified:';
        }
        
        if (result.latex_result) {
            resultDiv.innerHTML = `
                <div class="result-label">${labelText}</div>
                <div class="result-latex">\\(${result.latex_result}\\)</div>
            `;
        } else {
            resultDiv.innerHTML = `
                <div class="result-label">${labelText}</div>
                <div class="result-text">${result.result}</div>
            `;
        }
        
        // Show remaining variables if any
        if (result.variables && result.variables.length > 0) {
            const varsNote = document.createElement('div');
            varsNote.className = 'remaining-vars-note';
            varsNote.innerHTML = `<em>Remaining variables: ${result.variables.join(', ')}</em>`;
            resultDiv.appendChild(varsNote);
        }
        
        container.appendChild(resultDiv);
        
        // Trigger MathJax rendering
        if (window.MathJax) {
            window.MathJax.typesetPromise([container]).catch(err => {
                console.error('MathJax rendering error:', err);
            });
        }
    }

    async simplifyEquation() {
        if (!equationCanvas || equationCanvas.isEmpty()) {
            this.showStatus('No equation to simplify', 'error');
            return;
        }

        // Check connection first
        if (!api.getConnectionStatus()) {
            this.showStatus('Not connected to backend. Please wait for connection.', 'error');
            return;
        }

        const equation = equationCanvas.getEquation();
        if (!equation) return;

        const resultContainer = document.getElementById('simplify-result');

        try {
            // Show loading
            mathRenderer.showLoading(resultContainer, 'Simplifying...');

            // Send to backend
            const response = await api.simplifyEquation(equation.toJSON());

            if (response.success) {
                const result = response.data;
                this.results.simplification = result;

                // Render result
                this.renderSimplifyResult(resultContainer, result);
                this.showStatus('Equation simplified successfully', 'success');

            } else {
                throw new Error(response.error || 'Simplification failed');
            }

        } catch (error) {
            console.error('Simplification error:', error);
            mathRenderer.showError(resultContainer, error.message);
            this.showStatus('Simplification failed: ' + error.message, 'error');
        }
    }

    /**
     * Render simplification result
     */
    renderSimplifyResult(container, result) {
        container.innerHTML = '';
        
        const resultDiv = document.createElement('div');
        resultDiv.className = 'result-content';
        
        if (result.latex_result) {
            resultDiv.innerHTML = `
                <div class="result-label">Simplified:</div>
                <div class="result-latex">\\(${result.latex_result}\\)</div>
            `;
        } else {
            resultDiv.innerHTML = `
                <div class="result-label">Simplified:</div>
                <div class="result-text">${result.result}</div>
            `;
        }
        
        container.appendChild(resultDiv);
        
        // Trigger MathJax rendering
        if (window.MathJax) {
            window.MathJax.typesetPromise([container]).catch(err => {
                console.error('MathJax rendering error:', err);
            });
        }
    }

    /**
     * Get substitution values from the solve tab UI
     */
    getSolveSubstitutions() {
        const inputs = document.querySelectorAll('#substitution-inputs .substitution-input');
        const substitutions = {};

        inputs.forEach(input => {
            const varName = input.dataset.variable;
            const value = input.value.trim();

            if (value) {
                const numValue = parseFloat(value);
                substitutions[varName] = isNaN(numValue) ? value : numValue;
            }
        });

        return substitutions;
    }

    /**
     * Get selected variables to solve for
     */
    getSelectedSolveFor() {
        const selected = [];
        document.querySelectorAll('#solve-for-checkboxes input[type="checkbox"]:checked').forEach(cb => {
            selected.push(cb.value);
        });
        return selected;
    }

    /**
     * Solve the equation
     */
    async solveEquation() {
        if (!equationCanvas || equationCanvas.isEmpty()) {
            this.showStatus('No equation to solve', 'error');
            return;
        }

        // Check connection first
        if (!api.getConnectionStatus()) {
            this.showStatus('Not connected to backend. Please wait for connection.', 'error');
            return;
        }

        const equation = equationCanvas.getEquation();
        if (!equation) return;

        const resultContainer = document.getElementById('solve-result');
        
        // Clear any previous error
        mathRenderer.clearError(resultContainer);

        try {
            mathRenderer.showLoading(resultContainer, 'Solving equation...');

            // Get solve options
            const solveFor = this.getSelectedSolveFor();
            const substitutions = this.getSolveSubstitutions();

            // Send to backend
            const response = await api.solveEquation(equation.toJSON(), solveFor, substitutions);

            if (response.success) {
                const result = response.data;
                this.results.solve = result;

                // Handle case where equation doesn't have equality
                if (!result.has_equality) {
                    document.getElementById('solve-no-equality').style.display = 'flex';
                    document.getElementById('solve-options').style.display = 'none';
                    resultContainer.innerHTML = '';
                    this.showStatus(result.message, 'warning');
                    return;
                }

                // Render the solutions
                this.renderSolveResults(resultContainer, result);
                
                if (result.has_solutions) {
                    this.showStatus(`Found ${result.solutions.length} solution(s)`, 'success');
                } else {
                    this.showStatus(result.message || 'No solutions found', 'warning');
                }
            } else {
                throw new Error(response.error || 'Solve failed');
            }
        } catch (error) {
            console.error('Solve error:', error);
            // Use persistent error that requires manual dismissal
            mathRenderer.showError(resultContainer, error.message, true);
            this.showStatus('Solve failed', 'error');
        }
    }

    /**
     * Render solve results in the UI
     */
    renderSolveResults(container, result) {
        container.innerHTML = '';

        // Create header
        const header = document.createElement('div');
        header.className = 'solve-header';
        
        if (result.original_latex) {
            header.innerHTML = `<div class="original-equation">\\(${result.original_latex}\\)</div>`;
        }
        
        const solveForStr = result.solved_for.join(', ');
        header.innerHTML += `<div class="solved-for">Solving for: <strong>${solveForStr}</strong></div>`;
        
        if (result.message) {
            header.innerHTML += `<div class="solve-message">${result.message}</div>`;
        }
        
        container.appendChild(header);

        // Create solutions list
        if (result.has_solutions && result.solutions.length > 0) {
            const solutionsList = document.createElement('div');
            solutionsList.className = 'solutions-list';

            result.solutions.forEach((sol, index) => {
                const solutionDiv = document.createElement('div');
                solutionDiv.className = 'solution-item';

                // Show solution label for multiple solutions
                if (result.solutions.length > 1) {
                    const solutionLabel = document.createElement('div');
                    solutionLabel.className = 'solution-label';
                    solutionLabel.textContent = `Solution ${index + 1}:`;
                    solutionDiv.appendChild(solutionLabel);
                }

                // Display each variable's value
                for (const varName of Object.keys(sol.values)) {
                    const varValueDiv = document.createElement('div');
                    varValueDiv.className = 'solution-variable clickable-solution';
                    
                    const latexVal = sol.latex_values && sol.latex_values[varName];
                    const displayLatex = latexVal ? `${varName} = ${latexVal}` : null;
                    const displayText = `${varName} = ${sol.values[varName]}`;
                    
                    if (latexVal) {
                        varValueDiv.innerHTML = `<span class="var-name">${varName}</span> = <span class="solution-value">\\(${latexVal}\\)</span>`;
                    } else {
                        varValueDiv.innerHTML = `<span class="var-name">${varName}</span> = <span class="solution-value">${sol.values[varName]}</span>`;
                    }
                    
                    // Add numerical approximation if available
                    let numApprox = '';
                    if (sol.numerical_values && sol.numerical_values[varName] !== undefined) {
                        numApprox = ` ≈ ${sol.numerical_values[varName]}`;
                        const numSpan = document.createElement('span');
                        numSpan.className = 'numerical-approx';
                        numSpan.textContent = numApprox;
                        varValueDiv.appendChild(numSpan);
                    }
                    
                    // Add click handler to show full solution
                    varValueDiv.addEventListener('click', () => {
                        const fullHtml = displayLatex 
                            ? `\\(${displayLatex}\\)${numApprox ? `<br><span class="numerical-approx">${numApprox}</span>` : ''}`
                            : `${displayText}${numApprox}`;
                        this.showSolutionModal(fullHtml, `Solution for ${varName}`);
                    });
                    
                    // Add click hint
                    varValueDiv.title = 'Click to see full solution';
                    
                    solutionDiv.appendChild(varValueDiv);
                }

                solutionsList.appendChild(solutionDiv);
            });

            container.appendChild(solutionsList);
        } else {
            const noSolutions = document.createElement('div');
            noSolutions.className = 'no-solutions';
            noSolutions.textContent = result.message || 'No solutions found';
            container.appendChild(noSolutions);
        }

        // Show remaining variables if it's a symbolic solution
        if (result.is_symbolic && result.remaining_variables && result.remaining_variables.length > 0) {
            const symbolicNote = document.createElement('div');
            symbolicNote.className = 'symbolic-note';
            symbolicNote.innerHTML = `<em>Note: Solution is in terms of: ${result.remaining_variables.join(', ')}</em>`;
            container.appendChild(symbolicNote);
        }

        // Trigger MathJax rendering
        if (window.MathJax) {
            window.MathJax.typesetPromise([container]).catch(err => {
                console.error('MathJax rendering error:', err);
            });
        }
    }

    clearResults() {
        // Clear expression preview
        document.getElementById('sympy-code').textContent = '';
        
        // Clear all tab results
        const evaluateResult = document.getElementById('evaluate-result');
        if (evaluateResult) evaluateResult.innerHTML = '';
        
        const simplifyResult = document.getElementById('simplify-result');
        if (simplifyResult) simplifyResult.innerHTML = '';
        
        const solveResult = document.getElementById('solve-result');
        if (solveResult) solveResult.innerHTML = '';
        
        // Clear variable inputs
        const variableInputs = document.getElementById('variable-inputs');
        if (variableInputs) variableInputs.innerHTML = '';
        
        // Clear solve options
        const solveCheckboxes = document.getElementById('solve-for-checkboxes');
        if (solveCheckboxes) solveCheckboxes.innerHTML = '';
        
        const substitutionInputs = document.getElementById('substitution-inputs');
        if (substitutionInputs) substitutionInputs.innerHTML = '';
        
        // Reset solve panel state
        const noEqualityWarning = document.getElementById('solve-no-equality');
        if (noEqualityWarning) noEqualityWarning.style.display = 'none';
        
        const solveOptions = document.getElementById('solve-options');
        if (solveOptions) solveOptions.style.display = 'block';

        this.results = {};
        this.currentVariables = [];
    }

    updateUI() {
        // Update toolbar button states
        const undoBtn = document.getElementById('undo');
        const redoBtn = document.getElementById('redo');

        if (undoBtn) undoBtn.disabled = !equationCanvas || !equationCanvas.canUndo();
        if (redoBtn) redoBtn.disabled = !equationCanvas || !equationCanvas.canRedo();

        // Update SymPy code display
        if (equationCanvas && !equationCanvas.isEmpty()) {
            const equation = equationCanvas.getEquation();
            document.getElementById('sympy-code').textContent = equation.toString();
        } else {
            document.getElementById('sympy-code').textContent = '';
        }
    }

    handleKeyboard(e) {
        // Global keyboard shortcuts
        if (e.ctrlKey) {
            switch (e.key) {
                case 'z':
                    e.preventDefault();
                    this.undo();
                    break;
                case 'y':
                    e.preventDefault();
                    this.redo();
                    break;
                case 'Enter':
                    e.preventDefault();
                    this.evaluateEquation();
                    break;
                case 'l': // Ctrl+L for clear
                    e.preventDefault();
                    this.clearCanvas();
                    break;
            }
        }
        
        // Backspace to delete last element
        if (e.key === 'Backspace' && !e.target.matches('input, textarea')) {
            e.preventDefault();
            if (equationCanvas) {
                equationCanvas.deleteLastElement();
            }
        }
    }

    showStatus(message, type = 'info') {
        // Create a temporary status message
        const status = document.createElement('div');
        status.className = `status-message status-${type}`;
        status.textContent = message;
        status.style.cssText = `
            position: fixed;
            top: 60px;
            right: 20px;
            padding: 10px 20px;
            border-radius: 5px;
            color: white;
            font-weight: bold;
            z-index: 10000;
            animation: slideIn 0.3s ease-out;
        `;

        // Set colors based on type
        const colors = {
            success: '#28a745',
            error: '#dc3545',
            info: '#007bff',
            warning: '#ffc107'
        };
        status.style.backgroundColor = colors[type] || colors.info;

        document.body.appendChild(status);

        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (status.parentNode) {
                status.style.animation = 'slideOut 0.3s ease-in';
                setTimeout(() => {
                    if (status.parentNode) {
                        status.parentNode.removeChild(status);
                    }
                }, 300);
            }
        }, 3000);
    }

    // Export/import functionality
    exportEquation() {
        if (equationCanvas && !equationCanvas.isEmpty()) {
            const equationData = equationCanvas.exportEquation();
            const dataStr = JSON.stringify(equationData, null, 2);

            // Create download link
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = 'equation.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.showStatus('Equation exported successfully', 'success');
        } else {
            this.showStatus('No equation to export', 'warning');
        }
    }

    importEquation(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const equationData = JSON.parse(e.target.result);
                if (equationCanvas) {
                    equationCanvas.importEquation(equationData);
                    this.updateUI();
                    this.showStatus('Equation imported successfully', 'success');
                }
            } catch (error) {
                console.error('Import error:', error);
                this.showStatus('Failed to import equation: ' + error.message, 'error');
            }
        };
        reader.readAsText(file);
    }

    /**
     * Generate SymPy Python code from the current equation
     */
    generateSympyCode() {
        if (!equationCanvas || equationCanvas.isEmpty()) {
            return null;
        }

        const equation = equationCanvas.getEquation();
        if (!equation) {
            return null;
        }

        // Get variables from the equation
        const variables = equation.getVariables();
        const variablesArray = Array.from(variables);

        // Generate the SymPy code
        const sympyExpression = equation.toSympyCode();

        // Build the full Python file content
        let code = '';
        code += '# Generated by SymPy Equation GUI\n';
        code += '# https://github.com/sympy/sympy\n\n';
        code += 'from sympy import *\n\n';

        // Declare variables
        if (variablesArray.length > 0) {
            code += '# Define symbolic variables\n';
            code += `${variablesArray.join(', ')} = symbols('${variablesArray.join(' ')}')\n\n`;
        }

        // Create the expression
        code += '# Define the expression\n';
        code += `expr = ${sympyExpression}\n\n`;

        // Add some useful operations
        code += '# Display the expression\n';
        code += 'print("Expression:", expr)\n';
        code += 'print("LaTeX:", latex(expr))\n\n';

        // Add simplification
        code += '# Simplify the expression\n';
        code += 'simplified = simplify(expr)\n';
        code += 'print("Simplified:", simplified)\n\n';

        // Add evaluation example if there are variables
        if (variablesArray.length > 0) {
            code += '# Evaluate with specific values (example)\n';
            code += '# Uncomment and modify the values below:\n';
            const subsExample = variablesArray.map(v => `${v}: 1`).join(', ');
            code += `# result = expr.subs({${subsExample}})\n`;
            code += '# print("Result:", result)\n';
        }

        return code;
    }

    /**
     * Show the code generation modal with preview
     */
    showCodeModal() {
        // Check if canvas exists and has content
        if (!equationCanvas) {
            this.showStatus('Canvas not initialized', 'error');
            return;
        }
        
        if (equationCanvas.isEmpty()) {
            this.showStatus('Build an equation first, then click Generate Code', 'warning');
            return;
        }

        // Check for placeholders
        const equation = equationCanvas.getEquation();
        if (equation && equation.hasPlaceholders()) {
            this.showStatus('Fill all empty slots (□) before generating code', 'warning');
            return;
        }

        try {
            const code = this.generateSympyCode();
            
            if (!code) {
                this.showStatus('Failed to generate code - check your equation', 'error');
                return;
            }

            // Store the code for download
            this.generatedCode = code;

            // Display the code with syntax highlighting
            const codePreview = document.getElementById('code-preview');
            if (codePreview) {
                codePreview.innerHTML = this.highlightPythonSyntax(code);
            }

            // Show the modal
            const modal = document.getElementById('code-modal');
            if (modal) {
                modal.style.display = 'block';
            }
            
            this.showStatus('Code generated successfully!', 'success');
        } catch (error) {
            console.error('Error generating code:', error);
            this.showStatus('Error: ' + error.message, 'error');
        }
    }

    /**
     * Hide the code generation modal
     */
    hideCodeModal() {
        const modal = document.getElementById('code-modal');
        modal.style.display = 'none';
    }

    /**
     * Simple Python syntax highlighting using a token-based approach
     */
    highlightPythonSyntax(code) {
        const keywords = new Set(['from', 'import', 'print', 'def', 'class', 'return', 'if', 'else', 'elif', 'for', 'while', 'in', 'and', 'or', 'not', 'True', 'False', 'None']);
        const functions = new Set(['symbols', 'simplify', 'expand', 'factor', 'latex', 'sqrt', 'sin', 'cos', 'tan', 'log', 'exp', 'Abs', 'asin', 'acos', 'atan', 'Pow', 'Eq', 'subs']);
        
        // Process line by line
        const lines = code.split('\n');
        const highlightedLines = lines.map(line => {
            // Check if line is a comment
            const commentIndex = line.indexOf('#');
            let codePart = line;
            let commentPart = '';
            
            if (commentIndex !== -1) {
                codePart = line.substring(0, commentIndex);
                commentPart = line.substring(commentIndex);
            }
            
            // Escape HTML in both parts
            codePart = codePart
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            commentPart = commentPart
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            
            // Tokenize and highlight the code part
            // Match words, strings, and other characters
            const tokenRegex = /('[^']*'|"[^"]*"|\b[a-zA-Z_][a-zA-Z0-9_]*\b|[^\s])/g;
            codePart = codePart.replace(tokenRegex, (match) => {
                // Check if it's a string
                if (match.startsWith("'") || match.startsWith('"')) {
                    return `<span class="hl-string">${match}</span>`;
                }
                // Check if it's a keyword
                if (keywords.has(match)) {
                    return `<span class="hl-keyword">${match}</span>`;
                }
                // Check if it's a function
                if (functions.has(match)) {
                    return `<span class="hl-function">${match}</span>`;
                }
                return match;
            });
            
            // Wrap comment part
            if (commentPart) {
                commentPart = `<span class="hl-comment">${commentPart}</span>`;
            }
            
            return codePart + commentPart;
        });
        
        return highlightedLines.join('\n');
    }

    /**
     * Copy the generated code to clipboard
     */
    async copyCodeToClipboard() {
        if (!this.generatedCode) {
            this.showStatus('No code to copy', 'error');
            return;
        }

        try {
            await navigator.clipboard.writeText(this.generatedCode);
            this.showStatus('Code copied to clipboard!', 'success');
        } catch (error) {
            // Fallback for browsers that don't support clipboard API
            const textArea = document.createElement('textarea');
            textArea.value = this.generatedCode;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showStatus('Code copied to clipboard!', 'success');
        }
    }

    /**
     * Download the generated code as a Python file
     */
    downloadCode() {
        if (!this.generatedCode) {
            this.showStatus('No code to download', 'error');
            return;
        }

        // Create a blob with the code
        const blob = new Blob([this.generatedCode], { type: 'text/x-python' });
        const url = URL.createObjectURL(blob);

        // Create download link
        const a = document.createElement('a');
        a.href = url;
        a.download = 'sympy_equation.py';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showStatus('Code downloaded as sympy_equation.py', 'success');
        this.hideCodeModal();
    }

    // ==================== SAVED EQUATIONS ====================

    /**
     * Load saved equations from localStorage
     */
    loadSavedEquationsFromStorage() {
        try {
            const saved = localStorage.getItem('sympy-saved-equations');
            if (saved) {
                this.savedEquations = JSON.parse(saved);
            }
        } catch (e) {
            console.error('Failed to load saved equations:', e);
            this.savedEquations = [];
        }
        this.renderSavedEquations();
    }

    /**
     * Save equations to localStorage
     */
    saveSavedEquationsToStorage() {
        try {
            localStorage.setItem('sympy-saved-equations', JSON.stringify(this.savedEquations));
        } catch (e) {
            console.error('Failed to save equations to storage:', e);
        }
    }

    /**
     * Save the current equation
     */
    saveCurrentEquation() {
        if (!equationCanvas || equationCanvas.isEmpty()) {
            this.showStatus('No equation to save', 'warning');
            return;
        }

        const equation = equationCanvas.getEquation();
        if (!equation) return;

        // Check for placeholders
        if (equation.hasPlaceholders && equation.hasPlaceholders()) {
            this.showStatus('Fill all empty slots before saving', 'warning');
            return;
        }

        // Create saved equation object
        const savedEquation = {
            id: 'eq_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            data: equation.toJSON(),
            preview: equation.toString(),
            latex: equation.toLatex ? equation.toLatex() : null,
            timestamp: Date.now()
        };

        // Add to saved equations (most recent first)
        this.savedEquations.unshift(savedEquation);

        // Limit to 20 saved equations
        if (this.savedEquations.length > 20) {
            this.savedEquations = this.savedEquations.slice(0, 20);
        }

        this.saveSavedEquationsToStorage();
        this.renderSavedEquations();
        this.showStatus('Equation saved!', 'success');
    }

    /**
     * Load a saved equation into the canvas
     */
    loadSavedEquation(equationId) {
        const saved = this.savedEquations.find(eq => eq.id === equationId);
        if (!saved) {
            this.showStatus('Equation not found', 'error');
            return;
        }

        try {
            equationCanvas.importEquation(saved.data);
            this.showStatus('Equation loaded!', 'success');
        } catch (e) {
            console.error('Failed to load equation:', e);
            this.showStatus('Failed to load equation', 'error');
        }
    }

    /**
     * Delete a saved equation
     */
    deleteSavedEquation(equationId) {
        this.savedEquations = this.savedEquations.filter(eq => eq.id !== equationId);
        this.saveSavedEquationsToStorage();
        this.renderSavedEquations();
        this.showStatus('Equation deleted', 'info');
    }

    /**
     * Render the saved equations list
     */
    renderSavedEquations() {
        const container = document.getElementById('saved-equations-list');
        if (!container) return;

        if (this.savedEquations.length === 0) {
            container.innerHTML = '<p class="no-saved-equations">No saved equations yet</p>';
            return;
        }

        container.innerHTML = '';
        
        this.savedEquations.forEach(eq => {
            const item = document.createElement('div');
            item.className = 'saved-equation-item';
            item.dataset.equationId = eq.id;

            const preview = document.createElement('div');
            preview.className = 'saved-equation-preview';
            if (eq.latex) {
                preview.innerHTML = `\\(${eq.latex}\\)`;
            } else {
                preview.textContent = eq.preview || 'Equation';
            }

            const actions = document.createElement('div');
            actions.className = 'saved-equation-actions';

            const loadBtn = document.createElement('button');
            loadBtn.className = 'saved-equation-btn load-btn';
            loadBtn.textContent = 'Load';
            loadBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.loadSavedEquation(eq.id);
            });

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'saved-equation-btn delete-btn';
            deleteBtn.textContent = '×';
            deleteBtn.title = 'Delete';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteSavedEquation(eq.id);
            });

            actions.appendChild(loadBtn);
            actions.appendChild(deleteBtn);
            item.appendChild(preview);
            item.appendChild(actions);
            container.appendChild(item);

            // Also make clicking anywhere on the item load the equation
            item.addEventListener('click', () => this.loadSavedEquation(eq.id));
        });

        // Trigger MathJax rendering
        if (window.MathJax) {
            window.MathJax.typesetPromise([container]).catch(err => {
                console.error('MathJax rendering error:', err);
            });
        }
    }
}

// Add status message animations and connection indicator styles to CSS
const appStyles = `
@keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}

@keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
}

.connection-status {
    position: fixed;
    top: 10px;
    right: 20px;
    padding: 8px 16px;
    border-radius: 20px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 500;
    z-index: 10001;
    transition: all 0.3s ease;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}

.connection-status.fade-out {
    opacity: 0;
    transform: translateY(-20px);
    pointer-events: none;
}

.connection-status .status-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
}

.connection-status.connecting {
    background: #fff3cd;
    color: #856404;
}

.connection-status.connecting .status-dot {
    background: #ffc107;
    animation: pulse 1s infinite;
}

.connection-status.connected {
    background: #d4edda;
    color: #155724;
}

.connection-status.connected .status-dot {
    background: #28a745;
}

.connection-status.disconnected {
    background: #f8d7da;
    color: #721c24;
    cursor: pointer;
}

.connection-status.disconnected:hover {
    background: #f5c6cb;
}

.connection-status.disconnected .status-dot {
    background: #dc3545;
}

@keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
}
`;

// Initialize the application
let symPyApp;
document.addEventListener('DOMContentLoaded', () => {
    // Inject app styles
    if (!document.querySelector('style[data-app-styles]')) {
        const style = document.createElement('style');
        style.setAttribute('data-app-styles', 'true');
        style.textContent = appStyles;
        document.head.appendChild(style);
    }

    // Initialize the app
    symPyApp = new SymPyApp();

    // Set up periodic UI updates
    setInterval(() => {
        if (symPyApp) symPyApp.updateUI();
    }, 500);
});
