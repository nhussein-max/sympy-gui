/**
 * User-defined functions management UI
 */

class FunctionManager {
    constructor() {
        this.modal = document.getElementById('function-modal');
        this.form = document.getElementById('function-form');
        this.closeBtn = document.getElementById('function-modal-close');
        this.functionCanvas = null; // Will be initialized when modal opens

        this.init();
    }

    init() {
        this.attachEventListeners();
        this.loadFunctions();
    }

    attachEventListeners() {
        // Modal controls
        if (this.closeBtn) {
            this.closeBtn.onclick = () => this.closeModal();
        }

        // Close modal when clicking outside
        window.onclick = (event) => {
            if (event.target === this.modal) {
                this.closeModal();
            }
        };

        // Form submission
        if (this.form) {
            this.form.onsubmit = (e) => this.handleSubmit(e);
        }

        // Add keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'f') {
                e.preventDefault();
                this.openModal();
            }
        });
    }

    openModal() {
        this.modal.style.display = 'block';

        // Initialize mini canvas for function definition
        if (!this.functionCanvas) {
            // Create a simple input for now - can be enhanced later
            const canvasDiv = document.getElementById('function-canvas');
            if (canvasDiv) {
                canvasDiv.innerHTML = `
                    <input type="text" id="function-expression" placeholder="Enter expression (e.g., x**2 + 2*x + 1)" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
                    <small style="color: #666; margin-top: 5px; display: block;">Use Python/SymPy syntax: x**2, sin(x), etc.</small>
                `;
            }
        }
    }

    closeModal() {
        if (this.modal) {
            this.modal.style.display = 'none';
            this.modal.classList.add('hidden');
        }
        this.resetForm();
    }

    resetForm() {
        if (this.form) {
            this.form.reset();
        }
    }

    async handleSubmit(e) {
        e.preventDefault();

        const name = document.getElementById('function-name').value.trim();
        const argsString = document.getElementById('function-args').value.trim();
        const expressionInput = document.getElementById('function-expression');

        if (!name || !argsString || !expressionInput || !expressionInput.value.trim()) {
            this.showError('Please fill in all fields');
            return;
        }

        // Parse arguments
        const args = argsString.split(',').map(arg => arg.trim()).filter(arg => arg);

        if (args.length === 0) {
            this.showError('Please provide at least one argument');
            return;
        }

        // Validate function name
        if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
            this.showError('Invalid function name. Use letters, numbers, and underscores only.');
            return;
        }

        // Validate arguments
        for (const arg of args) {
            if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(arg)) {
                this.showError(`Invalid argument name: ${arg}`);
                return;
            }
        }

        try {
            // Show loading
            const submitBtn = this.form.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = 'Saving...';
            submitBtn.disabled = true;

            // Create equation node from expression
            // For now, create a simple symbol node - this will be enhanced
            const expression = EquationNode.createSymbol(expressionInput.value.trim());

            // Send to backend
            const response = await api.defineFunction(name, args, expression.toJSON());

            if (response.success) {
                this.showSuccess('Function defined successfully!');
                this.closeModal();
                this.loadFunctions(); // Refresh function list

                // Add to symbol palette
                if (window.symbolPalette) {
                    window.symbolPalette.addSymbol(new SymbolDefinition(
                        'function',
                        name,
                        'user-defined',
                        name,
                        `User-defined function: ${name}(${args.join(', ')})`
                    ));
                }
            } else {
                throw new Error(response.error || 'Failed to define function');
            }

        } catch (error) {
            console.error('Error defining function:', error);
            this.showError(error.message || 'Failed to define function');
        } finally {
            // Reset button
            const submitBtn = this.form.querySelector('button[type="submit"]');
            submitBtn.textContent = 'Save Function';
            submitBtn.disabled = false;
        }
    }

    async loadFunctions() {
        try {
            const response = await api.listFunctions();

            if (response.success) {
                this.displayFunctions(response.data || []);
            } else {
                console.error('Failed to load functions:', response.error);
            }
        } catch (error) {
            console.error('Error loading functions:', error);
        }
    }

    displayFunctions(functions) {
        // For now, just log them. In a full implementation, you'd show them in a list
        console.log('Available functions:', functions);

        // Update symbol palette with user-defined functions
        if (window.symbolPalette) {
            // Remove existing user-defined functions
            functions.forEach(func => {
                if (!window.symbolPalette.hasSymbol(func.name, 'function')) {
                    window.symbolPalette.addSymbol(new SymbolDefinition(
                        'function',
                        func.name,
                        'user-defined',
                        func.name,
                        func.description || `Function with ${func.arguments.length} arguments`
                    ));
                }
            });
        }
    }

    showError(message) {
        // Simple error display
        alert('Error: ' + message);
    }

    showSuccess(message) {
        // Simple success display
        alert('Success: ' + message);
    }

    // Method to get function info for use in equations
    getFunctionInfo(name) {
        // This would query the backend or cache for function information
        return {
            name,
            exists: true // Placeholder
        };
    }
}

// Initialize function manager when DOM is loaded
let functionManager;
document.addEventListener('DOMContentLoaded', () => {
    functionManager = new FunctionManager();
});
