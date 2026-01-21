/**
 * Main application logic for SymPy Equation GUI
 */

class SymPyApp {
    constructor() {
        this.currentEquation = null;
        this.variables = new Set();
        this.results = {};
        this.connectionStatusElement = null;

        this.init();
    }

    init() {
        this.createConnectionStatusIndicator();
        this.attachEventListeners();
        this.testApiConnection();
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
        document.getElementById('evaluate')?.addEventListener('click', () => this.evaluateEquation());
        document.getElementById('simplify')?.addEventListener('click', () => this.simplifyEquation());
        document.getElementById('generate-code')?.addEventListener('click', () => this.showCodeModal());

        // Variable input
        document.getElementById('update-variables')?.addEventListener('click', () => this.updateVariables());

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

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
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

        try {
            // Show loading
            mathRenderer.showLoading(document.getElementById('evaluation-result'), 'Evaluating...');

            // Get variable values
            const variables = this.getVariableValues();

            // Send to backend
            const response = await api.evaluateEquation(equation.toJSON(), variables);

            if (response.success) {
                const result = response.data;
                this.results.evaluation = result;

                // Update displays
                mathRenderer.renderResult(document.getElementById('evaluation-result'), result, 'latex');
                mathRenderer.renderVariables(document.getElementById('variables-list'), result.variables || []);

                // Show variable inputs if there are variables
                if (result.variables && result.variables.length > 0) {
                    mathRenderer.renderVariableInputs(document.getElementById('variable-inputs'), result.variables);
                }

                this.showStatus('Equation evaluated successfully', 'success');

            } else {
                throw new Error(response.error || 'Evaluation failed');
            }

        } catch (error) {
            console.error('Evaluation error:', error);
            mathRenderer.showError(document.getElementById('evaluation-result'), error.message);
            this.showStatus('Evaluation failed: ' + error.message, 'error');
        } finally {
            mathRenderer.hideLoading(document.getElementById('evaluation-result'));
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

        try {
            // Show loading
            mathRenderer.showLoading(document.getElementById('evaluation-result'), 'Simplifying...');

            // Send to backend
            const response = await api.simplifyEquation(equation.toJSON());

            if (response.success) {
                const result = response.data;
                this.results.simplification = result;

                // Update displays
                mathRenderer.renderResult(document.getElementById('evaluation-result'), result, 'latex');

                this.showStatus('Equation simplified successfully', 'success');

            } else {
                throw new Error(response.error || 'Simplification failed');
            }

        } catch (error) {
            console.error('Simplification error:', error);
            mathRenderer.showError(document.getElementById('evaluation-result'), error.message);
            this.showStatus('Simplification failed: ' + error.message, 'error');
        } finally {
            mathRenderer.hideLoading(document.getElementById('evaluation-result'));
        }
    }

    getVariableValues() {
        const inputs = document.querySelectorAll('#variable-inputs input');
        const variables = {};

        inputs.forEach(input => {
            const varName = input.dataset.variable;
            const value = input.value.trim();

            if (value) {
                // Try to parse as number, otherwise keep as string
                const numValue = parseFloat(value);
                variables[varName] = isNaN(numValue) ? value : numValue;
            }
        });

        return variables;
    }

    updateVariables() {
        // Re-evaluate with new variable values
        if (!equationCanvas.isEmpty()) {
            this.evaluateEquation();
        }
    }

    clearResults() {
        // Clear all result displays
        document.getElementById('sympy-code').textContent = '';
        document.getElementById('evaluation-result').innerHTML = '';
        document.getElementById('variables-list').innerHTML = '';
        document.getElementById('variable-inputs').innerHTML = '';

        this.results = {};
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
