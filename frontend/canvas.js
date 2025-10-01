/**
 * Equation canvas component for displaying and editing mathematical expressions
 */

class EquationCanvas {
    constructor(containerId, displayId) {
        this.container = document.getElementById(containerId);
        this.display = document.getElementById(displayId);
        this.equation = null; // Root EquationNode
        this.history = []; // For undo/redo
        this.historyIndex = -1;
        this.maxHistorySize = 50;

        this.init();
    }

    init() {
        this.attachEventListeners();
        this.clear();
    }

    attachEventListeners() {
        // Drag and drop events
        this.container.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.container.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.container.addEventListener('drop', (e) => this.handleDrop(e));

        // Click events for interaction
        this.container.addEventListener('click', (e) => this.handleClick(e));
    }

    handleDragOver(e) {
        e.preventDefault();
        this.container.classList.add('drop-zone');

        // Check if drop is valid
        try {
            const symbolData = JSON.parse(e.dataTransfer.getData('application/json'));
            const isValid = this.canAcceptSymbol(symbolData);
            this.container.classList.toggle('drop-valid', isValid);
            this.container.classList.toggle('drop-invalid', !isValid);
        } catch (error) {
            this.container.classList.add('drop-invalid');
        }
    }

    handleDragLeave(e) {
        // Only remove classes if leaving the container entirely
        if (!this.container.contains(e.relatedTarget)) {
            this.removeDropClasses();
        }
    }

    handleDrop(e) {
        e.preventDefault();
        this.removeDropClasses();

        try {
            const symbolData = JSON.parse(e.dataTransfer.getData('application/json'));
            this.addSymbol(symbolData);
        } catch (error) {
            console.error('Error handling drop:', error);
            this.showError('Invalid symbol dropped');
        }
    }

    handleClick(e) {
        // Handle clicks on equation elements for editing
        // This will be expanded in future phases
        console.log('Canvas clicked', e.target);
    }

    removeDropClasses() {
        this.container.classList.remove('drop-zone', 'drop-valid', 'drop-invalid');
    }

    canAcceptSymbol(symbolData) {
        // For now, accept all symbols. This will be enhanced with context awareness
        return true;
    }

    addSymbol(symbolData) {
        try {
            let node;

            if (symbolData.type === 'symbol') {
                node = EquationNode.createSymbol(symbolData.value);
            } else if (symbolData.type === 'operator') {
                // For operators, we need operands. For now, create with placeholders
                node = EquationNode.createOperator(symbolData.value,
                    EquationNode.createSymbol('?'),
                    EquationNode.createSymbol('?')
                );
            } else if (symbolData.type === 'function') {
                node = EquationNode.createFunction(symbolData.value,
                    EquationNode.createSymbol('x')
                );
            } else if (symbolData.type === 'bracket') {
                // Handle brackets - this is more complex
                return; // Skip for now
            }

            if (node) {
                this.setEquation(node);
                this.updateDisplay();
            }
        } catch (error) {
            console.error('Error adding symbol:', error);
            this.showError('Failed to add symbol');
        }
    }

    setEquation(equation) {
        if (equation) {
            // Save current state to history
            this.saveToHistory();

            this.equation = equation;
            this.updateDisplay();
        }
    }

    updateDisplay() {
        if (this.equation) {
            // Update LaTeX display
            const latex = this.equation.toLatex();
            this.display.innerHTML = `\\(${latex}\\)`;

            // Trigger MathJax to re-render
            if (window.MathJax) {
                window.MathJax.typesetPromise([this.display]).catch((err) => {
                    console.error('MathJax rendering error:', err);
                });
            }
        } else {
            this.display.innerHTML = '<span style="color: #999;">Drop symbols here to build an equation</span>';
        }
    }

    clear() {
        this.saveToHistory();
        this.equation = null;
        this.updateDisplay();
    }

    saveToHistory() {
        if (this.equation) {
            // Remove any history after current index
            this.history = this.history.slice(0, this.historyIndex + 1);

            // Add current state
            this.history.push(this.equation.clone());

            // Maintain max history size
            if (this.history.length > this.maxHistorySize) {
                this.history.shift();
            } else {
                this.historyIndex++;
            }
        }
    }

    undo() {
        if (this.canUndo()) {
            this.historyIndex--;
            this.equation = this.history[this.historyIndex] ? this.history[this.historyIndex].clone() : null;
            this.updateDisplay();
        }
    }

    redo() {
        if (this.canRedo()) {
            this.historyIndex++;
            this.equation = this.history[this.historyIndex].clone();
            this.updateDisplay();
        }
    }

    canUndo() {
        return this.historyIndex > 0 || (this.historyIndex === 0 && this.history.length > 0);
    }

    canRedo() {
        return this.historyIndex < this.history.length - 1;
    }

    getEquation() {
        return this.equation;
    }

    isEmpty() {
        return this.equation === null;
    }

    showError(message) {
        // Simple error display - could be enhanced
        console.error(message);
        const errorDiv = document.createElement('div');
        errorDiv.style.color = 'red';
        errorDiv.style.position = 'absolute';
        errorDiv.style.top = '10px';
        errorDiv.style.right = '10px';
        errorDiv.textContent = message;

        this.container.appendChild(errorDiv);
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 3000);
    }

    // Method to replace placeholders with actual values (for future enhancement)
    replacePlaceholder(placeholder, replacement) {
        // This will be implemented when we add more advanced editing features
        console.log('Replace placeholder:', placeholder, 'with:', replacement);
    }

    // Export equation as JSON
    exportEquation() {
        return this.equation ? this.equation.toJSON() : null;
    }

    // Import equation from JSON
    importEquation(jsonData) {
        try {
            if (jsonData) {
                this.setEquation(EquationNode.fromJSON(jsonData));
            } else {
                this.clear();
            }
        } catch (error) {
            console.error('Error importing equation:', error);
            this.showError('Failed to import equation');
        }
    }
}

// Initialize canvas when DOM is loaded
let equationCanvas;
document.addEventListener('DOMContentLoaded', () => {
    equationCanvas = new EquationCanvas('equation-canvas', 'equation-display');
});
