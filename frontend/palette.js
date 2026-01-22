/**
 * Symbol palette component for drag-and-drop equation building
 */

class SymbolPalette {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.symbols = SYMBOL_DEFINITIONS;
        this.draggedElement = null;
        this.dragOffset = { x: 0, y: 0 };
        this.quickVariables = new Set(); // Track quick-access variables

        this.init();
    }

    init() {
        this.render();
        this.attachEventListeners();
        this.attachVariableListener();
    }

    /**
     * Listen for variable additions from the canvas
     */
    attachVariableListener() {
        document.addEventListener('variableAdded', (e) => {
            const varName = e.detail.variable;
            if (varName && !this.quickVariables.has(varName)) {
                this.quickVariables.add(varName);
                this.renderQuickVariables();
            }
        });
    }

    render() {
        // Group symbols by category
        const categories = this.groupSymbolsByCategory();

        // Clear container
        this.container.innerHTML = '';

        // Create category sections
        Object.keys(categories).forEach(categoryName => {
            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'palette-category';

            const categoryTitle = document.createElement('h3');
            categoryTitle.textContent = this.formatCategoryName(categoryName);
            categoryDiv.appendChild(categoryTitle);

            const symbolsDiv = document.createElement('div');
            symbolsDiv.className = 'palette-symbols';

            categories[categoryName].forEach(symbolDef => {
                const symbolElement = this.createSymbolElement(symbolDef);
                symbolsDiv.appendChild(symbolElement);
            });

            categoryDiv.appendChild(symbolsDiv);
            this.container.appendChild(categoryDiv);

            // Add quick variables section after the values category
            if (categoryName === 'values') {
                this.renderQuickVariablesSection(categoryDiv);
            }
        });
    }

    /**
     * Render the quick variables section within the variables category
     */
    renderQuickVariablesSection(parentDiv) {
        // Create or update the quick variables container
        let quickSection = parentDiv.querySelector('.quick-variables-section');
        if (!quickSection) {
            quickSection = document.createElement('div');
            quickSection.className = 'quick-variables-section';
            parentDiv.appendChild(quickSection);
        }
        
        this.renderQuickVariablesContent(quickSection);
    }

    /**
     * Update quick variables without full re-render
     */
    renderQuickVariables() {
        const categories = this.container.querySelectorAll('.palette-category');
        categories.forEach(cat => {
            const title = cat.querySelector('h3');
            if (title && title.textContent === 'Values') {
                let quickSection = cat.querySelector('.quick-variables-section');
                if (!quickSection) {
                    quickSection = document.createElement('div');
                    quickSection.className = 'quick-variables-section';
                    cat.appendChild(quickSection);
                }
                this.renderQuickVariablesContent(quickSection);
            }
        });
    }

    /**
     * Render the content of quick variables section
     */
    renderQuickVariablesContent(container) {
        container.innerHTML = '';
        
        if (this.quickVariables.size === 0) {
            return; // Don't show section if no quick variables
        }

        const sectionTitle = document.createElement('div');
        sectionTitle.className = 'quick-variables-title';
        sectionTitle.textContent = 'Quick Access';
        container.appendChild(sectionTitle);

        const symbolsDiv = document.createElement('div');
        symbolsDiv.className = 'palette-symbols quick-variables-list';

        this.quickVariables.forEach(varName => {
            const varElement = this.createQuickVariableElement(varName);
            symbolsDiv.appendChild(varElement);
        });

        container.appendChild(symbolsDiv);
    }

    /**
     * Create a quick-access variable element with remove button
     */
    createQuickVariableElement(varName) {
        const wrapper = document.createElement('div');
        wrapper.className = 'quick-variable-wrapper';

        const element = document.createElement('div');
        element.className = 'symbol-item quick-variable-item';
        element.textContent = varName;
        element.title = `Quick access: ${varName}`;
        element.draggable = true;

        // Store symbol definition as data attribute
        element.dataset.symbolType = 'symbol';
        element.dataset.symbolValue = varName;
        element.dataset.symbolCategory = 'variables';

        wrapper.appendChild(element);

        // Add remove button
        const removeBtn = document.createElement('button');
        removeBtn.className = 'quick-variable-remove';
        removeBtn.innerHTML = '×';
        removeBtn.title = 'Remove from quick access';
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            this.removeQuickVariable(varName);
        });
        wrapper.appendChild(removeBtn);

        return wrapper;
    }

    /**
     * Remove a variable from quick access
     */
    removeQuickVariable(varName) {
        this.quickVariables.delete(varName);
        this.renderQuickVariables();
    }

    groupSymbolsByCategory() {
        const categories = {};

        this.symbols.forEach(symbol => {
            if (!categories[symbol.category]) {
                categories[symbol.category] = [];
            }
            categories[symbol.category].push(symbol);
        });

        return categories;
    }

    formatCategoryName(category) {
        const names = {
            'values': 'Values',
            'constants': 'Constants',
            'operators': 'Operators',
            'comparison': 'Comparison',
            'trig': 'Trigonometry',
            'functions': 'Functions',
            'brackets': 'Grouping'
        };
        return names[category] || category.charAt(0).toUpperCase() + category.slice(1);
    }

    createSymbolElement(symbolDef) {
        const element = document.createElement('div');
        element.className = 'symbol-item';
        element.textContent = symbolDef.displayName;
        element.title = symbolDef.tooltip;
        element.draggable = true;

        // Store symbol definition as data attribute
        element.dataset.symbolType = symbolDef.type;
        element.dataset.symbolValue = symbolDef.value;
        element.dataset.symbolCategory = symbolDef.category;

        return element;
    }

    attachEventListeners() {
        // Drag start event
        this.container.addEventListener('dragstart', (e) => {
            if (e.target.classList.contains('symbol-item')) {
                this.handleDragStart(e);
            }
        });

        // Drag end event
        this.container.addEventListener('dragend', (e) => {
            if (e.target.classList.contains('symbol-item')) {
                this.handleDragEnd(e);
            }
        });

        // Prevent default drag behavior on palette
        this.container.addEventListener('dragover', (e) => {
            e.preventDefault();
        });

        // Click event for replace mode
        this.container.addEventListener('click', (e) => {
            const symbolItem = e.target.closest('.symbol-item');
            if (symbolItem) {
                this.handleSymbolClick(e, symbolItem);
            }
        });
    }

    /**
     * Handle click on symbol (for replace mode)
     */
    handleSymbolClick(e, symbolItem) {
        // Check if canvas is in replace mode
        if (window.equationCanvas && window.equationCanvas.isInReplaceMode()) {
            e.preventDefault();
            e.stopPropagation();
            
            // Don't process if item is incompatible
            if (symbolItem.classList.contains('palette-incompatible')) {
                return;
            }
            
            const symbolData = {
                type: symbolItem.dataset.symbolType,
                value: symbolItem.dataset.symbolValue,
                category: symbolItem.dataset.symbolCategory
            };
            
            // Perform the replacement
            window.equationCanvas.handleReplaceModeClick(symbolData);
        }
    }

    handleDragStart(e) {
        this.draggedElement = e.target;

        // Calculate offset for smooth dragging
        const rect = e.target.getBoundingClientRect();
        this.dragOffset.x = e.clientX - rect.left;
        this.dragOffset.y = e.clientY - rect.top;

        // Add dragging class for visual feedback
        e.target.classList.add('dragging');

        // Set drag data
        const symbolData = {
            type: e.target.dataset.symbolType,
            value: e.target.dataset.symbolValue,
            category: e.target.dataset.symbolCategory
        };
        e.dataTransfer.setData('application/json', JSON.stringify(symbolData));
        e.dataTransfer.effectAllowed = 'copy';
    }

    handleDragEnd(e) {
        this.draggedElement = null;
        e.target.classList.remove('dragging');
    }

    // Method to add custom symbols (for user-defined functions)
    addSymbol(symbolDef) {
        this.symbols.push(symbolDef);
        this.render();
    }

    // Method to remove symbols
    removeSymbol(value, type = null) {
        this.symbols = this.symbols.filter(symbol =>
            !(symbol.value === value && (type === null || symbol.type === type))
        );
        this.render();
    }

    // Method to filter symbols (for search functionality)
    filterSymbols(query) {
        if (!query.trim()) {
            // Show all symbols
            this.container.querySelectorAll('.symbol-item').forEach(item => {
                item.style.display = 'flex';
            });
            return;
        }

        const lowerQuery = query.toLowerCase();
        this.container.querySelectorAll('.symbol-item').forEach(item => {
            const text = item.textContent.toLowerCase();
            const tooltip = item.title.toLowerCase();
            const matches = text.includes(lowerQuery) || tooltip.includes(lowerQuery);
            item.style.display = matches ? 'flex' : 'none';
        });
    }

    // Method to get symbol by value and type
    getSymbol(value, type) {
        return this.symbols.find(symbol => symbol.value === value && symbol.type === type);
    }

    // Method to check if symbol exists
    hasSymbol(value, type) {
        return this.symbols.some(symbol => symbol.value === value && symbol.type === type);
    }
}

// Initialize palette when DOM is loaded
let symbolPalette;
document.addEventListener('DOMContentLoaded', () => {
    symbolPalette = new SymbolPalette('symbol-palette');
});
