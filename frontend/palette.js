/**
 * Symbol palette component for drag-and-drop equation building
 */

class SymbolPalette {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.symbols = SYMBOL_DEFINITIONS;
        this.draggedElement = null;
        this.dragOffset = { x: 0, y: 0 };

        this.init();
    }

    init() {
        this.render();
        this.attachEventListeners();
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
        });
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
            'numbers': 'Numbers',
            'constants': 'Constants',
            'variables': 'Variables',
            'arithmetic': 'Arithmetic',
            'exponents': 'Exponents',
            'comparison': 'Comparison',
            'trig': 'Trigonometry',
            'algebraic': 'Algebraic',
            'brackets': 'Brackets'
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
