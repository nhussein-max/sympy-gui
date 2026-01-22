/**
 * Rendering utilities for mathematical expressions and symbols
 */

class MathRenderer {
    constructor() {
        this.mathJaxReady = false;
        this.initMathJax();
    }

    initMathJax() {
        // Wait for MathJax to be ready
        if (window.MathJax) {
            this.mathJaxReady = true;
        } else {
            // Check periodically
            const checkMathJax = () => {
                if (window.MathJax) {
                    this.mathJaxReady = true;
                    console.log('MathJax is ready');
                } else {
                    setTimeout(checkMathJax, 100);
                }
            };
            checkMathJax();
        }
    }

    async renderLatex(element, latex) {
        if (!element) return;

        // Wrap LaTeX in delimiters
        const wrappedLatex = `\\(${latex}\\)`;
        element.innerHTML = wrappedLatex;

        // Render with MathJax if available
        if (this.mathJaxReady && window.MathJax) {
            try {
                await window.MathJax.typesetPromise([element]);
            } catch (error) {
                console.error('MathJax rendering error:', error);
                // Fallback to plain text
                element.innerHTML = latex;
            }
        }
    }

    renderEquation(element, equation) {
        if (!equation) {
            element.innerHTML = '<span style="color: #999; font-style: italic;">Drop symbols here to build an equation</span>';
            return;
        }

        const latex = equation.toLatex();
        this.renderLatex(element, latex);
    }

    renderResult(element, result, type = 'text') {
        if (!element) return;

        if (type === 'latex' && result.latex_result) {
            this.renderLatex(element, result.latex_result);
        } else if (result.result !== undefined) {
            element.textContent = result.result;
        } else {
            element.textContent = 'No result';
        }
    }

    renderSympyCode(element, code) {
        if (!element) return;

        element.textContent = code || 'No code generated';
        // Add syntax highlighting if available
        if (window.Prism) {
            window.Prism.highlightElement(element);
        }
    }

    renderVariables(element, variables) {
        if (!element) return;

        if (!variables || variables.length === 0) {
            element.innerHTML = '<span style="color: #999;">No variables found</span>';
            return;
        }

        const varList = variables.map(variable => `<span class="variable">${variable}</span>`).join(', ');
        element.innerHTML = varList;
    }

    renderVariableInputs(container, variables) {
        if (!container) return;

        container.innerHTML = '';

        if (!variables || variables.length === 0) {
            container.innerHTML = '<p style="color: #999; font-style: italic;">No variables to set</p>';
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

    highlightElement(element, type = 'success') {
        if (!element) return;

        const originalClasses = element.className;
        element.classList.add(`highlight-${type}`);

        setTimeout(() => {
            element.className = originalClasses;
        }, 1000);
    }

    showLoading(element, message = 'Processing...') {
        if (!element) return;

        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'loading-indicator';
        loadingDiv.innerHTML = `
            <div class="spinner"></div>
            <span>${message}</span>
        `;

        element.innerHTML = '';
        element.appendChild(loadingDiv);

        return loadingDiv;
    }

    hideLoading(element) {
        if (!element) return;

        const loading = element.querySelector('.loading-indicator');
        if (loading) {
            loading.remove();
        }
    }

    showError(element, message, persistent = false) {
        if (!element) return;

        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.innerHTML = `
            <span class="error-icon">⚠️</span>
            <span class="error-text">${message}</span>
            ${persistent ? '<button class="error-close-btn" title="Dismiss">×</button>' : ''}
        `;

        element.innerHTML = '';
        element.appendChild(errorDiv);

        // Add close button handler for persistent errors
        if (persistent) {
            const closeBtn = errorDiv.querySelector('.error-close-btn');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    errorDiv.remove();
                });
            }
        } else {
            // Auto-hide after 5 seconds for non-persistent errors
            setTimeout(() => {
                if (errorDiv.parentNode) {
                    errorDiv.remove();
                }
            }, 5000);
        }
    }

    clearError(element) {
        if (!element) return;

        const error = element.querySelector('.error-message');
        if (error) {
            error.remove();
        }
    }

    // Utility method to format numbers for display
    formatNumber(value, precision = 6) {
        if (typeof value === 'number') {
            // Check if it's an integer
            if (Number.isInteger(value)) {
                return value.toString();
            }

            // Check if it's a simple fraction
            const str = value.toString();
            if (str.includes('.') && str.split('.')[1].length > precision) {
                return value.toFixed(precision);
            }

            return str;
        }
        return value;
    }

    // Method to create a visual representation of an equation tree (for debugging)
    renderEquationTree(container, equation, level = 0) {
        if (!container || !equation) return;

        const item = document.createElement('div');
        item.className = 'tree-item';
        item.style.marginLeft = `${level * 20}px`;

        const type = document.createElement('span');
        type.className = 'tree-type';
        type.textContent = equation.type;

        const value = document.createElement('span');
        value.className = 'tree-value';
        value.textContent = equation.value;

        item.appendChild(type);
        item.appendChild(value);

        if (equation.children && equation.children.length > 0) {
            const children = document.createElement('div');
            children.className = 'tree-children';

            equation.children.forEach(child => {
                this.renderEquationTree(children, child, level + 1);
            });

            item.appendChild(children);
        }

        container.appendChild(item);
    }
}

// Add some CSS for the renderer elements
const rendererStyles = `
<style>
.highlight-success {
    background-color: #d4edda !important;
    border-color: #c3e6cb !important;
    animation: highlight-pulse 1s ease-out;
}

.highlight-error {
    background-color: #f8d7da !important;
    border-color: #f5c6cb !important;
    animation: highlight-pulse 1s ease-out;
}

@keyframes highlight-pulse {
    0% { transform: scale(1); }
    50% { transform: scale(1.02); }
    100% { transform: scale(1); }
}

.loading-indicator {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    color: #666;
}

.spinner {
    width: 20px;
    height: 20px;
    border: 2px solid #f3f3f3;
    border-top: 2px solid #667eea;
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin-right: 10px;
}

@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}

.error-message {
    display: flex;
    align-items: flex-start;
    padding: 12px 15px;
    background-color: #f8d7da;
    border: 1px solid #f5c6cb;
    border-radius: 8px;
    color: #721c24;
    position: relative;
}

.error-icon {
    margin-right: 10px;
    font-size: 16px;
    flex-shrink: 0;
}

.error-text {
    flex: 1;
    line-height: 1.4;
}

.error-close-btn {
    position: absolute;
    top: 8px;
    right: 8px;
    background: none;
    border: none;
    font-size: 18px;
    color: #721c24;
    cursor: pointer;
    padding: 0 5px;
    line-height: 1;
    opacity: 0.7;
    transition: opacity 0.2s;
}

.error-close-btn:hover {
    opacity: 1;
}

.variable {
    background-color: #e9ecef;
    padding: 2px 6px;
    border-radius: 3px;
    font-family: monospace;
    margin: 0 2px;
}

.tree-item {
    padding: 2px 0;
    font-family: monospace;
    font-size: 12px;
}

.tree-type {
    color: #007bff;
    margin-right: 5px;
}

.tree-value {
    color: #28a745;
    font-weight: bold;
}

.tree-children {
    border-left: 1px solid #dee2e6;
    margin-left: 10px;
    padding-left: 10px;
}
</style>
`;

// Inject styles into document head
document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('style[data-renderer-styles]')) {
        const style = document.createElement('style');
        style.setAttribute('data-renderer-styles', 'true');
        style.textContent = rendererStyles;
        document.head.appendChild(style);
    }
});

// Global renderer instance
let mathRenderer;
document.addEventListener('DOMContentLoaded', () => {
    mathRenderer = new MathRenderer();
});
