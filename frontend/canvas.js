/**
 * Equation canvas component for displaying and editing mathematical expressions
 * Redesigned with block-based rendering and remove buttons
 */

class EquationCanvas {
    constructor(containerId, displayId) {
        this.container = document.getElementById(containerId);
        this.display = document.getElementById(displayId);
        this.equation = null; // Root EquationNode
        this.history = []; // For undo/redo
        this.historyIndex = -1;
        this.maxHistorySize = 50;
        this.selectedPlaceholder = null;
        this.selectedPlaceholderId = null;
        this.selectedBlockId = null; // For selecting any block
        this.nodeIdCounter = 0; // For generating unique node IDs
        this.hoveredBlockId = null; // For hover-based targeting during drag
        this.hoveredPlaceholderId = null; // For hover-based placeholder targeting
        this.isDraggingOver = false; // Track if we're dragging over the canvas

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
        
        // Double-click to edit number blocks
        this.container.addEventListener('dblclick', (e) => this.handleDoubleClick(e));
    }

    handleDoubleClick(e) {
        const block = e.target.closest('.equation-block-symbol');
        if (block && !block.classList.contains('equation-block-editing')) {
            const nodeId = block.dataset.nodeId;
            const node = this.findNodeById(this.equation, nodeId);
            
            // Check if it's a number (not a variable or constant)
            if (node && node.type === NodeType.SYMBOL && !node.isPlaceholder) {
                const value = node.value;
                // If it looks like a number or could be edited as one
                if (/^-?\d*\.?\d*$/.test(value) || value.length === 1) {
                    this.saveToHistory();
                    node.isEditing = true;
                    this.updateDisplay();
                }
            }
        }
    }

    handleDragOver(e) {
        e.preventDefault();
        this.container.classList.add('drop-zone');
        this.container.classList.add('drop-valid');
        this.isDraggingOver = true;

        // Find the block being hovered over (if any)
        const hoveredBlock = this.findHoveredBlock(e.target);
        this.updateHoveredBlock(hoveredBlock);
    }

    /**
     * Find the nearest equation block or placeholder that can be targeted
     */
    findHoveredBlock(target) {
        // First check if we're hovering over a placeholder
        const placeholder = target.closest('.equation-placeholder');
        if (placeholder) {
            return { element: placeholder, isPlaceholder: true, id: placeholder.dataset.placeholderId };
        }
        
        // Check for placeholder block
        const placeholderBlock = target.closest('.equation-block-placeholder');
        if (placeholderBlock) {
            const innerPlaceholder = placeholderBlock.querySelector('.equation-placeholder');
            if (innerPlaceholder) {
                return { element: innerPlaceholder, isPlaceholder: true, id: innerPlaceholder.dataset.placeholderId };
            }
        }

        // Find the closest regular block, excluding currently editing blocks
        const block = target.closest('.equation-block');
        if (block && !block.classList.contains('equation-block-editing')) {
            return { element: block, isPlaceholder: false, id: block.dataset.nodeId };
        }
        return null;
    }

    /**
     * Update the currently hovered block/placeholder highlight
     */
    updateHoveredBlock(hoverInfo) {
        // Remove previous hover highlights
        this.container.querySelectorAll('.equation-block.drag-hover-target').forEach(el => {
            el.classList.remove('drag-hover-target');
        });
        this.container.querySelectorAll('.equation-placeholder.drag-hover-target').forEach(el => {
            el.classList.remove('drag-hover-target');
        });

        if (hoverInfo) {
            // Only highlight if no block is already selected
            if (!this.selectedBlockId && !this.selectedPlaceholderId) {
                if (hoverInfo.isPlaceholder) {
                    this.hoveredPlaceholderId = hoverInfo.id;
                    this.hoveredBlockId = null;
                } else {
                    this.hoveredBlockId = hoverInfo.id;
                    this.hoveredPlaceholderId = null;
                }
                hoverInfo.element.classList.add('drag-hover-target');
            }
        } else {
            this.hoveredBlockId = null;
            this.hoveredPlaceholderId = null;
        }
    }

    handleDragLeave(e) {
        if (!this.container.contains(e.relatedTarget)) {
            this.removeDropClasses();
            this.clearHoverTarget();
        }
    }

    /**
     * Clear the hover target highlight
     */
    clearHoverTarget() {
        this.hoveredBlockId = null;
        this.hoveredPlaceholderId = null;
        this.isDraggingOver = false;
        this.container.querySelectorAll('.drag-hover-target').forEach(el => {
            el.classList.remove('drag-hover-target');
        });
    }

    handleDrop(e) {
        e.preventDefault();
        this.removeDropClasses();
        
        // Capture the hovered block/placeholder ID before clearing
        const targetBlockId = this.selectedBlockId || this.hoveredBlockId;
        const targetPlaceholderId = this.selectedPlaceholderId || this.hoveredPlaceholderId;
        this.clearHoverTarget();

        try {
            const symbolData = JSON.parse(e.dataTransfer.getData('application/json'));
            this.addSymbol(symbolData, targetBlockId, targetPlaceholderId);
        } catch (error) {
            console.error('Error handling drop:', error);
            this.showError('Invalid symbol dropped');
        }
    }

    handleClick(e) {
        // Handle remove button clicks
        const removeBtn = e.target.closest('.block-remove-btn');
        if (removeBtn) {
            e.stopPropagation();
            const nodeId = removeBtn.dataset.nodeId;
            this.removeNodeById(nodeId);
            return;
        }

        // Handle number input confirmation
        const numberInput = e.target.closest('.number-input');
        if (numberInput) {
            e.stopPropagation();
            return; // Don't propagate, let input handle it
        }

        // Handle number confirm button
        const confirmBtn = e.target.closest('.number-confirm-btn');
        if (confirmBtn) {
            e.stopPropagation();
            const nodeId = confirmBtn.dataset.nodeId;
            const input = this.container.querySelector(`.number-input[data-node-id="${nodeId}"]`);
            if (input) {
                this.confirmNumberInput(nodeId, input.value);
            }
            return;
        }

        // Handle variable confirm button
        const varConfirmBtn = e.target.closest('.variable-confirm-btn');
        if (varConfirmBtn) {
            e.stopPropagation();
            const nodeId = varConfirmBtn.dataset.nodeId;
            const input = this.container.querySelector(`.variable-input-field[data-node-id="${nodeId}"]`);
            if (input) {
                this.confirmVariableInput(nodeId, input.value);
            }
            return;
        }

        // Handle variable input field clicks
        const varInput = e.target.closest('.variable-input-field');
        if (varInput) {
            e.stopPropagation();
            return;
        }

        // Handle placeholder selection
        const placeholder = e.target.closest('.equation-placeholder');
        if (placeholder) {
            this.selectPlaceholder(placeholder);
            return;
        }
        
        // Handle block selection (for choosing where to apply operations)
        const block = e.target.closest('.equation-block');
        if (block && !block.classList.contains('equation-block-placeholder')) {
            this.selectBlock(block);
            return;
        }

        // Clicked elsewhere - clear selection
        this.clearSelection();
    }

    selectBlock(element) {
        this.clearSelection();
        element.classList.add('selected-block');
        this.selectedBlockId = element.dataset.nodeId;
        this.selectedPlaceholder = null;
        this.selectedPlaceholderId = null;
    }

    clearSelection() {
        this.clearPlaceholderSelection();
        this.selectedBlockId = null;
        this.container.querySelectorAll('.equation-block.selected-block').forEach(el => {
            el.classList.remove('selected-block');
        });
    }

    selectPlaceholder(element) {
        this.clearPlaceholderSelection();
        element.classList.add('selected');
        this.selectedPlaceholder = element;
        this.selectedPlaceholderId = element.dataset.placeholderId;
    }

    clearPlaceholderSelection() {
        if (this.selectedPlaceholder) {
            this.selectedPlaceholder.classList.remove('selected');
        }
        this.selectedPlaceholder = null;
        this.selectedPlaceholderId = null;
        this.container.querySelectorAll('.equation-placeholder.selected').forEach(el => {
            el.classList.remove('selected');
        });
    }

    removeDropClasses() {
        this.container.classList.remove('drop-zone', 'drop-valid', 'drop-invalid');
    }

    /**
     * Generate a unique node ID
     */
    generateNodeId() {
        return 'node_' + (++this.nodeIdCounter) + '_' + Math.random().toString(36).substr(2, 5);
    }

    /**
     * Assign IDs to all nodes in the tree
     */
    assignNodeIds(node) {
        if (!node) return;
        if (!node.nodeId) {
            node.nodeId = this.generateNodeId();
        }
        if (node.children) {
            node.children.forEach(child => this.assignNodeIds(child));
        }
    }

    /**
     * Main method to add a symbol to the equation
     * @param {Object} symbolData - The symbol data from the palette
     * @param {string} targetBlockId - Optional block ID from hover targeting
     * @param {string} targetPlaceholderId - Optional placeholder ID from hover targeting
     */
    addSymbol(symbolData, targetBlockId = null, targetPlaceholderId = null) {
        try {
            let value = symbolData.value;
            if (symbolData.type === 'operator') {
                value = this.normalizeOperator(value);
            }

            // Handle number input block specially
            if (symbolData.type === 'number-input') {
                this.handleNumberInputDrop(targetBlockId, targetPlaceholderId);
                return;
            }

            // Handle variable input block specially
            if (symbolData.type === 'variable-input') {
                this.handleVariableInputDrop(targetBlockId, targetPlaceholderId);
                return;
            }

            // Handle bracket/parentheses - wrap current expression or create group
            if (symbolData.type === 'bracket') {
                this.handleBracketDrop(symbolData, value, targetBlockId, targetPlaceholderId);
                return;
            }

            // Use targetPlaceholderId (from hover) or selectedPlaceholderId (from click)
            const effectivePlaceholderId = targetPlaceholderId || this.selectedPlaceholderId;

            // If there's a target placeholder, replace it
            if (effectivePlaceholderId && this.equation) {
                const newNode = this.createNodeFromSymbol(symbolData, value);
                if (newNode) {
                    this.assignNodeIds(newNode);
                    const replaced = this.replacePlaceholderById(
                        this.equation, 
                        effectivePlaceholderId, 
                        newNode
                    );
                    if (replaced) {
                        this.clearSelection();
                        this.saveToHistory();
                        this.updateDisplay();
                        return;
                    }
                }
            }

            // Use targetBlockId (from hover) or selectedBlockId (from click)
            const effectiveBlockId = targetBlockId || this.selectedBlockId;

            // If there's a target block (selected or hovered), apply operation to it
            if (effectiveBlockId && this.equation) {
                const handled = this.handleOperationOnTargetBlock(symbolData, value, effectiveBlockId);
                if (handled) {
                    this.clearSelection();
                    this.saveToHistory();
                    this.updateDisplay();
                    return;
                }
            }

            // Build equation based on current state
            if (this.equation === null) {
                this.handleFirstSymbol(symbolData, value);
            } else {
                this.handleSubsequentSymbol(symbolData, value);
            }

            this.assignNodeIds(this.equation);
            this.clearSelection();
            this.saveToHistory();
            this.updateDisplay();
        } catch (error) {
            console.error('Error adding symbol:', error);
            this.showError('Failed to add symbol');
        }
    }

    /**
     * Handle dropping a number input block
     */
    handleNumberInputDrop(targetBlockId = null, targetPlaceholderId = null) {
        this.saveToHistory();
        
        // Create a number node that will be editable
        const numNode = EquationNode.createSymbol('0');
        numNode.isEditing = true;
        this.assignNodeIds(numNode);

        // Use targetPlaceholderId (from hover) or selectedPlaceholderId (from click)
        const effectivePlaceholderId = targetPlaceholderId || this.selectedPlaceholderId;

        if (this.equation === null) {
            this.equation = numNode;
        } else if (effectivePlaceholderId) {
            this.replacePlaceholderById(this.equation, effectivePlaceholderId, numNode);
        } else if (this.hasPlaceholders(this.equation)) {
            this.fillFirstPlaceholder(this.equation, numNode);
        } else {
            this.equation = EquationNode.createOperator('*', this.equation, numNode);
            this.assignNodeIds(this.equation);
        }

        this.clearSelection();
        this.updateDisplay();
    }

    /**
     * Handle dropping a variable input block
     */
    handleVariableInputDrop(targetBlockId = null, targetPlaceholderId = null) {
        this.saveToHistory();
        
        // Create a variable node that will be editable (defaults to 'x')
        const varNode = EquationNode.createSymbol('x');
        varNode.isEditing = true;
        varNode.isVariableInput = true;  // Flag to distinguish from number input
        this.assignNodeIds(varNode);

        // Use targetPlaceholderId (from hover) or selectedPlaceholderId (from click)
        const effectivePlaceholderId = targetPlaceholderId || this.selectedPlaceholderId;

        if (this.equation === null) {
            this.equation = varNode;
        } else if (effectivePlaceholderId) {
            this.replacePlaceholderById(this.equation, effectivePlaceholderId, varNode);
        } else if (this.hasPlaceholders(this.equation)) {
            this.fillFirstPlaceholder(this.equation, varNode);
        } else {
            this.equation = EquationNode.createOperator('*', this.equation, varNode);
            this.assignNodeIds(this.equation);
        }

        this.clearSelection();
        this.updateDisplay();
    }

    /**
     * Confirm number input and update node value
     */
    confirmNumberInput(nodeId, value) {
        // Validate the number
        const numValue = value.trim();
        if (numValue === '' || isNaN(parseFloat(numValue))) {
            this.showError('Please enter a valid number');
            return;
        }

        // Find and update the node
        this.saveToHistory();
        this.updateNodeValue(this.equation, nodeId, numValue);
        this.updateDisplay();
    }

    /**
     * Confirm variable input and update node value
     */
    confirmVariableInput(nodeId, value) {
        // Validate the variable name
        const varValue = value.trim();
        if (varValue === '') {
            // Default to 'x' if empty
            this.saveToHistory();
            this.updateNodeValue(this.equation, nodeId, 'x', false);
            this.notifyVariableAdded('x');
            this.updateDisplay();
            return;
        }

        // Variable names should be valid identifiers (letters, optionally with numbers/underscores)
        if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(varValue)) {
            this.showError('Please enter a valid variable name (letters, numbers, underscores)');
            return;
        }

        // Find and update the node
        this.saveToHistory();
        this.updateNodeValue(this.equation, nodeId, varValue, false);
        this.notifyVariableAdded(varValue);
        this.updateDisplay();
    }

    /**
     * Notify palette that a variable was added (for quick-access)
     */
    notifyVariableAdded(varName) {
        // Dispatch a custom event that palette can listen to
        const event = new CustomEvent('variableAdded', {
            detail: { variable: varName }
        });
        document.dispatchEvent(event);
    }

    /**
     * Update a node's value by ID
     */
    updateNodeValue(node, nodeId, newValue, clearVariableFlag = true) {
        if (!node) return false;
        if (node.nodeId === nodeId) {
            node.value = newValue;
            node.isEditing = false;
            if (clearVariableFlag) {
                node.isVariableInput = false;
            }
            return true;
        }
        for (const child of node.children) {
            if (this.updateNodeValue(child, nodeId, newValue, clearVariableFlag)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Handle applying an operation to a target block (selected or hovered)
     */
    handleOperationOnTargetBlock(symbolData, value, targetBlockId) {
        // Find the target node
        const targetNode = this.findNodeById(this.equation, targetBlockId);
        if (!targetNode) return false;

        if (symbolData.type === 'operator') {
            // Wrap the target node with the operator
            return this.wrapNodeWithOperator(targetBlockId, value);
        } else if (symbolData.type === 'function') {
            // Wrap the target node with the function
            const funcValue = value === '√' ? 'sqrt' : value;
            return this.wrapNodeWithFunction(targetBlockId, funcValue);
        } else if (symbolData.type === 'symbol') {
            // Replace the target node (if it makes sense) or add multiplication
            return this.addSymbolToSelectedBlock(targetBlockId, value);
        }

        return false;
    }

    /**
     * Find a node by its ID
     */
    findNodeById(node, nodeId) {
        if (!node) return null;
        if (node.nodeId === nodeId) return node;
        for (const child of node.children) {
            const found = this.findNodeById(child, nodeId);
            if (found) return found;
        }
        return null;
    }

    /**
     * Wrap a node with an operator (node becomes left operand)
     */
    wrapNodeWithOperator(nodeId, operator) {
        if (this.equation.nodeId === nodeId) {
            // Wrapping root node
            const placeholder = this.createPlaceholder();
            this.equation = EquationNode.createOperator(operator, this.equation, placeholder);
            this.assignNodeIds(this.equation);
            return true;
        }

        // Find parent and wrap
        return this.wrapNodeInParent(this.equation, nodeId, (node) => {
            const placeholder = this.createPlaceholder();
            const newNode = EquationNode.createOperator(operator, node, placeholder);
            this.assignNodeIds(newNode);
            return newNode;
        });
    }

    /**
     * Wrap a node with a function
     */
    wrapNodeWithFunction(nodeId, funcName) {
        if (this.equation.nodeId === nodeId) {
            this.equation = EquationNode.createFunction(funcName, this.equation);
            this.assignNodeIds(this.equation);
            return true;
        }

        return this.wrapNodeInParent(this.equation, nodeId, (node) => {
            const newNode = EquationNode.createFunction(funcName, node);
            this.assignNodeIds(newNode);
            return newNode;
        });
    }

    /**
     * Add a symbol multiplied to the selected block
     */
    addSymbolToSelectedBlock(nodeId, value) {
        const newSymbol = EquationNode.createSymbol(value);
        this.assignNodeIds(newSymbol);

        if (this.equation.nodeId === nodeId) {
            this.equation = EquationNode.createOperator('*', this.equation, newSymbol);
            this.assignNodeIds(this.equation);
            return true;
        }

        return this.wrapNodeInParent(this.equation, nodeId, (node) => {
            const newNode = EquationNode.createOperator('*', node, newSymbol);
            this.assignNodeIds(newNode);
            return newNode;
        });
    }

    /**
     * Helper to wrap a node within its parent
     */
    wrapNodeInParent(parent, nodeId, wrapFn) {
        if (!parent || !parent.children) return false;

        for (let i = 0; i < parent.children.length; i++) {
            if (parent.children[i].nodeId === nodeId) {
                parent.children[i] = wrapFn(parent.children[i]);
                return true;
            }
            if (this.wrapNodeInParent(parent.children[i], nodeId, wrapFn)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Handle dropping a bracket/parenthesis
     */
    handleBracketDrop(symbolData, value, targetBlockId = null, targetPlaceholderId = null) {
        // value is now '()', '[]', or '{}'
        let bracketType = value;
        // Normalize if single character was passed
        if (value === '(' || value === ')') bracketType = '()';
        if (value === '[' || value === ']') bracketType = '[]';
        if (value === '{' || value === '}') bracketType = '{}';

        this.saveToHistory();

        // Use targetBlockId (from hover) or selectedBlockId (from click)
        const effectiveBlockId = targetBlockId || this.selectedBlockId;
        // Use targetPlaceholderId (from hover) or selectedPlaceholderId (from click)
        const effectivePlaceholderId = targetPlaceholderId || this.selectedPlaceholderId;

        if (this.equation === null) {
            // Empty canvas - create group with placeholder
            this.equation = EquationNode.createGroup(bracketType, this.createPlaceholder());
        } else if (effectivePlaceholderId) {
            // Replace placeholder with a group containing placeholder
            const group = EquationNode.createGroup(bracketType, this.createPlaceholder());
            this.assignNodeIds(group);
            this.replacePlaceholderById(this.equation, effectivePlaceholderId, group);
        } else if (effectiveBlockId) {
            // Wrap target block in parentheses
            if (this.equation.nodeId === effectiveBlockId) {
                this.equation = EquationNode.createGroup(bracketType, this.equation);
            } else {
                this.wrapNodeInParent(this.equation, effectiveBlockId, (node) => {
                    return EquationNode.createGroup(bracketType, node);
                });
            }
        } else {
            // Wrap entire current equation in parentheses
            this.equation = EquationNode.createGroup(bracketType, this.equation);
        }

        this.assignNodeIds(this.equation);
        this.clearSelection();
        this.updateDisplay();
    }

    /**
     * Remove a node by its ID - unwraps content instead of deleting everything
     * If inner content is placeholder, removes the whole thing
     */
    removeNodeById(nodeId) {
        if (!this.equation) return;

        this.saveToHistory();

        // If removing the root node
        if (this.equation.nodeId === nodeId) {
            // For operators/functions/groups, try to unwrap to first non-placeholder child
            if (this.equation.children && this.equation.children.length > 0) {
                if (this.equation.type === NodeType.OPERATOR && this.equation.children.length === 2) {
                    const leftChild = this.equation.children[0];
                    const rightChild = this.equation.children[1];
                    
                    // If both are placeholders, clear
                    if (this.isPlaceholderNode(leftChild) && this.isPlaceholderNode(rightChild)) {
                        this.equation = null;
                    } else if (this.isPlaceholderNode(leftChild)) {
                        this.equation = rightChild;
                    } else {
                        this.equation = leftChild;
                    }
                } else {
                    // For functions/groups, check if inner is placeholder
                    const innerChild = this.equation.children[0];
                    if (this.isPlaceholderNode(innerChild)) {
                        this.equation = null;
                    } else {
                        this.equation = innerChild;
                    }
                }
            } else {
                this.equation = null;
            }
            this.updateDisplay();
            return;
        }

        // Find and unwrap the node
        this.unwrapNodeFromTree(this.equation, nodeId);
        this.updateDisplay();
    }

    /**
     * Recursively find and unwrap a node from the tree (keep its content)
     * If the inner content is a placeholder, just replace with placeholder
     */
    unwrapNodeFromTree(parent, nodeId) {
        if (!parent || !parent.children) return false;

        for (let i = 0; i < parent.children.length; i++) {
            const child = parent.children[i];
            if (child.nodeId === nodeId) {
                // Unwrap based on node type
                if (child.type === NodeType.SYMBOL) {
                    // For symbols, replace with placeholder
                    parent.children[i] = this.createPlaceholder();
                    this.assignNodeIds(parent.children[i]);
                } else if (child.type === NodeType.OPERATOR && child.children.length === 2) {
                    // For binary operators, keep the left child (if it's not a placeholder)
                    const leftChild = child.children[0];
                    const rightChild = child.children[1];
                    
                    // If left is placeholder, try right; if both placeholders, just use placeholder
                    if (this.isPlaceholderNode(leftChild) && this.isPlaceholderNode(rightChild)) {
                        parent.children[i] = this.createPlaceholder();
                        this.assignNodeIds(parent.children[i]);
                    } else if (this.isPlaceholderNode(leftChild)) {
                        parent.children[i] = rightChild;
                    } else {
                        parent.children[i] = leftChild;
                    }
                } else if (child.children && child.children.length > 0) {
                    // For functions/groups, check if inner content is placeholder
                    const innerChild = child.children[0];
                    if (this.isPlaceholderNode(innerChild)) {
                        // Inner is placeholder, replace whole thing with placeholder
                        parent.children[i] = this.createPlaceholder();
                        this.assignNodeIds(parent.children[i]);
                    } else {
                        // Inner has content, unwrap to that content
                        parent.children[i] = innerChild;
                    }
                } else {
                    // Fallback: replace with placeholder
                    parent.children[i] = this.createPlaceholder();
                    this.assignNodeIds(parent.children[i]);
                }
                return true;
            }
            if (this.unwrapNodeFromTree(child, nodeId)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Check if a node is a placeholder
     */
    isPlaceholderNode(node) {
        return node && (node.isPlaceholder || node.value === '□' || node.value === '?');
    }

    normalizeOperator(value) {
        const operatorMap = { '×': '*', '÷': '/', '−': '-' };
        return operatorMap[value] || value;
    }

    createNodeFromSymbol(symbolData, value) {
        let node;
        if (symbolData.type === 'symbol') {
            node = EquationNode.createSymbol(value);
        } else if (symbolData.type === 'operator') {
            node = EquationNode.createOperator(value,
                this.createPlaceholder(),
                this.createPlaceholder()
            );
        } else if (symbolData.type === 'function') {
            const funcValue = value === '√' ? 'sqrt' : value;
            node = EquationNode.createFunction(funcValue, this.createPlaceholder());
        }
        if (node) {
            this.assignNodeIds(node);
        }
        return node;
    }

    handleFirstSymbol(symbolData, value) {
        if (symbolData.type === 'symbol') {
            this.equation = EquationNode.createSymbol(value);
        } else if (symbolData.type === 'operator') {
            this.equation = EquationNode.createOperator(value,
                this.createPlaceholder(),
                this.createPlaceholder()
            );
        } else if (symbolData.type === 'function') {
            const funcValue = value === '√' ? 'sqrt' : value;
            this.equation = EquationNode.createFunction(funcValue, this.createPlaceholder());
        }
    }

    handleSubsequentSymbol(symbolData, value) {
        if (symbolData.type === 'symbol') {
            if (this.hasPlaceholders(this.equation)) {
                const newNode = EquationNode.createSymbol(value);
                this.assignNodeIds(newNode);
                this.fillFirstPlaceholder(this.equation, newNode);
            } else {
                const newNode = EquationNode.createSymbol(value);
                this.assignNodeIds(newNode);
                this.equation = EquationNode.createOperator('*', this.equation, newNode);
            }
        } else if (symbolData.type === 'operator') {
            this.equation = EquationNode.createOperator(value,
                this.equation,
                this.createPlaceholder()
            );
        } else if (symbolData.type === 'function') {
            const funcValue = value === '√' ? 'sqrt' : value;
            if (this.hasPlaceholders(this.equation)) {
                const func = EquationNode.createFunction(funcValue, this.createPlaceholder());
                this.assignNodeIds(func);
                this.fillFirstPlaceholder(this.equation, func);
            } else {
                this.equation = EquationNode.createFunction(funcValue, this.equation);
            }
        }
    }

    createPlaceholder() {
        const placeholder = EquationNode.createSymbol('□');
        placeholder.isPlaceholder = true;
        placeholder.placeholderId = 'ph_' + Math.random().toString(36).substr(2, 9);
        placeholder.nodeId = this.generateNodeId();
        return placeholder;
    }

    hasPlaceholders(node) {
        if (!node) return false;
        if (node.isPlaceholder) return true;
        if (node.value === '□' || node.value === '?') return true;
        for (const child of node.children) {
            if (this.hasPlaceholders(child)) return true;
        }
        return false;
    }

    fillFirstPlaceholder(node, newNode) {
        if (!node) return false;
        for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i];
            if (child.isPlaceholder || child.value === '□' || child.value === '?') {
                node.children[i] = newNode;
                return true;
            }
            if (this.fillFirstPlaceholder(child, newNode)) {
                return true;
            }
        }
        return false;
    }

    replacePlaceholderById(node, placeholderId, newNode) {
        if (!node) return false;
        if (node.placeholderId === placeholderId) {
            // This shouldn't happen for root, but handle it
            return false;
        }
        for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i];
            if (child.placeholderId === placeholderId) {
                node.children[i] = newNode;
                return true;
            }
            if (this.replacePlaceholderById(child, placeholderId, newNode)) {
                return true;
            }
        }
        return false;
    }

    deleteLastElement() {
        if (!this.equation) return;
        this.saveToHistory();
        
        if (this.equation.type === NodeType.SYMBOL) {
            this.equation = null;
        } else if (this.equation.children.length > 0) {
            const lastChildIndex = this.equation.children.length - 1;
            const lastChild = this.equation.children[lastChildIndex];
            
            if (lastChild.isPlaceholder || lastChild.value === '□') {
                if (this.equation.children.length >= 1) {
                    this.equation = this.equation.children[0];
                } else {
                    this.equation = null;
                }
            } else {
                this.equation.children[lastChildIndex] = this.createPlaceholder();
            }
        }
        
        this.updateDisplay();
    }

    setEquation(equation) {
        if (equation !== undefined) {
            this.saveToHistory();
            this.equation = equation;
            this.assignNodeIds(this.equation);
            this.updateDisplay();
        }
    }

    updateDisplay() {
        if (this.equation) {
            this.display.innerHTML = '';
            
            // Create block-based display
            const blocksContainer = document.createElement('div');
            blocksContainer.className = 'equation-blocks-container';
            const equationHtml = this.renderEquationToBlocks(this.equation, true);
            blocksContainer.appendChild(equationHtml);
            this.display.appendChild(blocksContainer);

            // LaTeX preview
            const latex = this.equation.toLatex();
            const latexContainer = document.createElement('div');
            latexContainer.className = 'equation-latex';
            latexContainer.innerHTML = `\\(${latex}\\)`;
            this.display.appendChild(latexContainer);

            if (window.MathJax) {
                window.MathJax.typesetPromise([latexContainer]).catch((err) => {
                    console.error('MathJax rendering error:', err);
                });
            }
        } else {
            this.display.innerHTML = '<span class="canvas-placeholder-text">Drop symbols here to build an equation</span>';
        }
    }

    /**
     * Render equation to block-based HTML with remove buttons
     */
    renderEquationToBlocks(node, isRoot = false) {
        const block = document.createElement('div');
        block.className = 'equation-block';
        block.dataset.nodeId = node.nodeId || 'unknown';
        
        if (node.isPlaceholder || node.value === '□' || node.value === '?') {
            block.classList.add('equation-block-placeholder');
            
            const placeholder = document.createElement('span');
            placeholder.className = 'equation-placeholder';
            placeholder.dataset.placeholderId = node.placeholderId || 'unknown';
            placeholder.textContent = '□';
            placeholder.title = 'Click to select, then drop a symbol';
            block.appendChild(placeholder);
            
        } else if (node.type === NodeType.SYMBOL) {
            block.classList.add('equation-block-symbol');
            
            // Check if this is an editable field
            if (node.isEditing) {
                block.classList.add('equation-block-editing');
                
                const inputWrapper = document.createElement('div');
                inputWrapper.className = node.isVariableInput ? 'variable-input-wrapper' : 'number-input-wrapper';
                
                const input = document.createElement('input');
                input.type = 'text';
                
                if (node.isVariableInput) {
                    // Variable input
                    input.className = 'variable-input-field';
                    input.dataset.nodeId = node.nodeId;
                    input.value = node.value === 'x' ? '' : node.value;
                    input.placeholder = 'x';
                    input.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            this.confirmVariableInput(node.nodeId, input.value || 'x');
                        }
                        e.stopPropagation();
                    });
                } else {
                    // Number input
                    input.className = 'number-input';
                    input.dataset.nodeId = node.nodeId;
                    input.value = node.value === '0' ? '' : node.value;
                    input.placeholder = '0';
                    input.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            this.confirmNumberInput(node.nodeId, input.value || '0');
                        }
                        e.stopPropagation();
                    });
                }
                
                input.addEventListener('click', (e) => e.stopPropagation());
                inputWrapper.appendChild(input);
                
                const confirmBtn = document.createElement('button');
                confirmBtn.className = node.isVariableInput ? 'variable-confirm-btn' : 'number-confirm-btn';
                confirmBtn.dataset.nodeId = node.nodeId;
                confirmBtn.textContent = '✓';
                confirmBtn.title = node.isVariableInput ? 'Confirm variable' : 'Confirm number';
                inputWrapper.appendChild(confirmBtn);
                
                block.appendChild(inputWrapper);
                
                // Focus the input after rendering
                setTimeout(() => input.focus(), 50);
            } else {
                const content = document.createElement('span');
                content.className = 'block-content';
                content.textContent = node.value;
                block.appendChild(content);
            }
            
            // Add remove button
            block.appendChild(this.createRemoveButton(node.nodeId));
            
        } else if (node.type === NodeType.OPERATOR) {
            block.classList.add('equation-block-operator');
            
            const innerContent = document.createElement('div');
            innerContent.className = 'block-inner';
            
            if (node.children.length === 2) {
                innerContent.appendChild(this.renderEquationToBlocks(node.children[0]));
                
                const opSpan = document.createElement('span');
                opSpan.className = 'block-operator-symbol';
                opSpan.textContent = ` ${this.displayOperator(node.value)} `;
                innerContent.appendChild(opSpan);
                
                innerContent.appendChild(this.renderEquationToBlocks(node.children[1]));
            }
            
            block.appendChild(innerContent);
            block.appendChild(this.createRemoveButton(node.nodeId));
            
        } else if (node.type === NodeType.FUNCTION) {
            block.classList.add('equation-block-function');
            
            const innerContent = document.createElement('div');
            innerContent.className = 'block-inner';
            
            const funcName = document.createElement('span');
            funcName.className = 'block-function-name';
            funcName.textContent = node.value;
            innerContent.appendChild(funcName);
            
            const openParen = document.createElement('span');
            openParen.textContent = '(';
            openParen.className = 'block-paren';
            innerContent.appendChild(openParen);
            
            if (node.children.length > 0) {
                innerContent.appendChild(this.renderEquationToBlocks(node.children[0]));
            }
            
            const closeParen = document.createElement('span');
            closeParen.textContent = ')';
            closeParen.className = 'block-paren';
            innerContent.appendChild(closeParen);
            
            block.appendChild(innerContent);
            block.appendChild(this.createRemoveButton(node.nodeId));
            
        } else if (node.type === NodeType.GROUP) {
            block.classList.add('equation-block-group');
            
            const innerContent = document.createElement('div');
            innerContent.className = 'block-inner';
            
            const openBracket = document.createElement('span');
            openBracket.className = 'block-bracket';
            openBracket.textContent = node.value ? node.value[0] : '(';
            innerContent.appendChild(openBracket);
            
            if (node.children.length > 0) {
                innerContent.appendChild(this.renderEquationToBlocks(node.children[0]));
            }
            
            const closeBracket = document.createElement('span');
            closeBracket.className = 'block-bracket';
            closeBracket.textContent = node.value ? node.value[1] : ')';
            innerContent.appendChild(closeBracket);
            
            block.appendChild(innerContent);
            block.appendChild(this.createRemoveButton(node.nodeId));
        }

        return block;
    }

    /**
     * Create a remove button for a block
     */
    createRemoveButton(nodeId) {
        const btn = document.createElement('button');
        btn.className = 'block-remove-btn';
        btn.dataset.nodeId = nodeId;
        btn.innerHTML = '×';
        btn.title = 'Remove this element';
        return btn;
    }

    displayOperator(op) {
        const displayMap = { '*': '×', '/': '÷', '-': '−' };
        return displayMap[op] || op;
    }

    clear() {
        if (this.equation !== null) {
            this.saveToHistory();
        }
        this.equation = null;
        this.clearPlaceholderSelection();
        this.updateDisplay();
    }

    saveToHistory() {
        const currentState = this.equation ? this.cloneEquation(this.equation) : null;
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(currentState);
        if (this.history.length > this.maxHistorySize) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
    }

    cloneEquation(node) {
        if (!node) return null;
        const clone = new EquationNode(node.type, node.value);
        clone.isPlaceholder = node.isPlaceholder;
        clone.placeholderId = node.placeholderId;
        clone.nodeId = node.nodeId;
        clone.isEditing = node.isEditing;
        clone.isVariableInput = node.isVariableInput;
        clone.children = node.children.map(child => this.cloneEquation(child));
        return clone;
    }

    undo() {
        if (this.canUndo()) {
            this.historyIndex--;
            if (this.historyIndex >= 0 && this.history[this.historyIndex]) {
                this.equation = this.cloneEquation(this.history[this.historyIndex]);
            } else {
                this.equation = null;
            }
            this.updateDisplay();
        }
    }

    redo() {
        if (this.canRedo()) {
            this.historyIndex++;
            this.equation = this.cloneEquation(this.history[this.historyIndex]);
            this.updateDisplay();
        }
    }

    canUndo() { return this.historyIndex > 0; }
    canRedo() { return this.historyIndex < this.history.length - 1; }
    getEquation() { return this.equation; }
    isEmpty() { return this.equation === null; }

    showError(message) {
        console.error(message);
        const errorDiv = document.createElement('div');
        errorDiv.className = 'canvas-error';
        errorDiv.textContent = message;
        this.container.appendChild(errorDiv);
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 3000);
    }

    exportEquation() {
        return this.equation ? this.equation.toJSON() : null;
    }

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
