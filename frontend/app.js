/**
 * Main application logic for SymPy Equation GUI
 */

class SymPyApp {
    constructor() {
        this.currentEquation = null;
        this.variables = new Set();
        this.results = {};

        this.init();
    }

    init() {
        this.attachEventListeners();
        this.testApiConnection();
    }

    attachEventListeners() {
        // Canvas toolbar buttons
        document.getElementById('clear-canvas')?.addEventListener('click', () => this.clearCanvas());
        document.getElementById('undo')?.addEventListener('click', () => this.undo());
        document.getElementById('redo')?.addEventListener('click', () => this.redo());
        document.getElementById('evaluate')?.addEventListener('click', () => this.evaluateEquation());
        document.getElementById('simplify')?.addEventListener('click', () => this.simplifyEquation());

        // Variable input
        document.getElementById('update-variables')?.addEventListener('click', () => this.updateVariables());

        // Function modal trigger (add button somewhere in UI)
        // For now, you can open it with Ctrl+F

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    }

    async testApiConnection() {
        try {
            const isConnected = await api.testConnection();
            if (isConnected) {
                console.log('API connection successful');
                this.showStatus('Connected to backend', 'success');
            } else {
                console.warn('API connection failed');
                this.showStatus('Backend connection failed', 'error');
            }
        } catch (error) {
            console.error('API test failed:', error);
            this.showStatus('Backend connection failed', 'error');
        }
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

                // Update canvas with simplified equation if possible
                // This would require parsing the result back to an equation tree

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

        if (undoBtn) undoBtn.disabled = !equationCanvas.canUndo();
        if (redoBtn) redoBtn.disabled = !equationCanvas.canRedo();

        // Update SymPy code display
        if (!equationCanvas.isEmpty()) {
            const equation = equationCanvas.getEquation();
            // This would require converting to SymPy code, but for now just show the equation string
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
    }

    showStatus(message, type = 'info') {
        // Create a temporary status message
        const status = document.createElement('div');
        status.className = `status-message status-${type}`;
        status.textContent = message;
        status.style.cssText = `
            position: fixed;
            top: 20px;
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
}

// Add status message animations to CSS
const statusStyles = `
<style>
@keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}

@keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
}
</style>
`;

// Initialize the application
let symPyApp;
document.addEventListener('DOMContentLoaded', () => {
    // Inject status styles
    if (!document.querySelector('style[data-status-styles]')) {
        const style = document.createElement('style');
        style.setAttribute('data-status-styles', 'true');
        style.textContent = statusStyles;
        document.head.appendChild(style);
    }

    // Initialize the app
    symPyApp = new SymPyApp();

    // Set up periodic UI updates
    setInterval(() => {
        if (symPyApp) symPyApp.updateUI();
    }, 100);
});
