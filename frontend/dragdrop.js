/**
 * Enhanced drag-and-drop functionality for equation building
 */

class DragDropManager {
    constructor() {
        this.draggedElement = null;
        this.dragImage = null;
        this.dropZones = [];
        this.isDragging = false;

        this.init();
    }

    init() {
        this.attachGlobalListeners();
    }

    attachGlobalListeners() {
        // Global drag events for visual feedback
        document.addEventListener('dragstart', (e) => this.handleGlobalDragStart(e));
        document.addEventListener('dragend', (e) => this.handleGlobalDragEnd(e));
        document.addEventListener('dragover', (e) => this.handleGlobalDragOver(e));
        document.addEventListener('drop', (e) => this.handleGlobalDrop(e));
        
        // Track mouse position for drag image
        document.addEventListener('drag', (e) => this.handleDrag(e));
    }

    handleGlobalDragStart(e) {
        this.isDragging = true;
        this.draggedElement = e.target;

        // Create custom drag image for better visual feedback
        if (e.target.classList.contains('symbol-item')) {
            this.createDragImage(e.target, e);
        }

        // Add global dragging class
        document.body.classList.add('dragging-active');
    }

    handleGlobalDragEnd(e) {
        this.isDragging = false;
        this.draggedElement = null;

        // Clean up drag image
        this.removeDragImage();

        // Remove global dragging class
        document.body.classList.remove('dragging-active');

        // Reset drop zones
        this.resetDropZones();
    }

    handleGlobalDragOver(e) {
        e.preventDefault(); // Allow drop
    }

    handleDrag(e) {
        // Update drag image position
        if (this.dragImage && e.clientX > 0 && e.clientY > 0) {
            this.updateDragImagePosition(e);
        }
    }

    handleGlobalDrop(e) {
        e.preventDefault(); // Prevent default browser behavior
        this.removeDragImage();
    }

    createDragImage(element, event) {
        // Remove any existing drag image
        this.removeDragImage();
        
        // Create a visual copy of the dragged element
        this.dragImage = element.cloneNode(true);
        this.dragImage.style.cssText = `
            position: fixed;
            pointer-events: none;
            opacity: 0.9;
            z-index: 10000;
            transform: scale(1.1) rotate(5deg);
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            border-color: #667eea;
            background: white;
        `;
        this.dragImage.classList.add('drag-image');
        this.dragImage.classList.remove('dragging');

        document.body.appendChild(this.dragImage);

        // Position the drag image at initial mouse position
        if (event) {
            this.updateDragImagePosition(event);
        }
        
        // Use a transparent pixel as the native drag image
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        event.dataTransfer.setDragImage(canvas, 0, 0);
    }

    updateDragImagePosition(e) {
        if (!this.dragImage) return;

        const x = e.clientX - 20;
        const y = e.clientY - 20;
        
        this.dragImage.style.left = `${x}px`;
        this.dragImage.style.top = `${y}px`;
    }

    removeDragImage() {
        if (this.dragImage && this.dragImage.parentNode) {
            this.dragImage.parentNode.removeChild(this.dragImage);
        }
        this.dragImage = null;
    }

    registerDropZone(element, callbacks) {
        const dropZone = {
            element,
            callbacks,
            originalClasses: element.className
        };

        // Attach drop zone listeners
        element.addEventListener('dragenter', (e) => this.handleDragEnter(e, dropZone));
        element.addEventListener('dragleave', (e) => this.handleDragLeave(e, dropZone));
        element.addEventListener('dragover', (e) => this.handleDragOver(e, dropZone));
        element.addEventListener('drop', (e) => this.handleDrop(e, dropZone));

        this.dropZones.push(dropZone);
    }

    handleDragEnter(e, dropZone) {
        if (!this.isValidDropTarget(dropZone)) return;

        dropZone.element.classList.add('drop-zone');

        if (dropZone.callbacks.onDragEnter) {
            dropZone.callbacks.onDragEnter(e, dropZone);
        }
    }

    handleDragLeave(e, dropZone) {
        // Only remove classes if leaving the drop zone entirely
        if (this.isLeavingDropZone(e, dropZone.element)) {
            dropZone.element.classList.remove('drop-zone', 'drop-valid', 'drop-invalid');

            if (dropZone.callbacks.onDragLeave) {
                dropZone.callbacks.onDragLeave(e, dropZone);
            }
        }
    }

    handleDragOver(e, dropZone) {
        e.preventDefault();

        if (!this.isValidDropTarget(dropZone)) return;

        // Check if drop is valid
        const isValid = this.validateDrop(dropZone);

        dropZone.element.classList.add('drop-zone');
        dropZone.element.classList.toggle('drop-valid', isValid);
        dropZone.element.classList.toggle('drop-invalid', !isValid);

        if (dropZone.callbacks.onDragOver) {
            dropZone.callbacks.onDragOver(e, dropZone, isValid);
        }
    }

    handleDrop(e, dropZone) {
        e.preventDefault();
        e.stopPropagation();

        dropZone.element.classList.remove('drop-zone', 'drop-valid', 'drop-invalid');

        if (!this.isValidDropTarget(dropZone)) return;

        const isValid = this.validateDrop(dropZone);
        if (!isValid) return;

        try {
            const data = JSON.parse(e.dataTransfer.getData('application/json'));

            if (dropZone.callbacks.onDrop) {
                dropZone.callbacks.onDrop(e, dropZone, data);
            }
        } catch (error) {
            console.error('Error parsing drop data:', error);
        }
    }

    isValidDropTarget(dropZone) {
        // Check if the dragged element can be dropped on this zone
        return this.isDragging && this.draggedElement;
    }

    validateDrop(dropZone) {
        // Validate if the current drag operation is valid for this drop zone
        if (!this.draggedElement) return false;

        try {
            const symbolType = this.draggedElement.dataset.symbolType;
            const symbolValue = this.draggedElement.dataset.symbolValue;
            const symbolCategory = this.draggedElement.dataset.symbolCategory;

            if (!symbolType || !symbolValue) return false;

            const data = {
                type: symbolType,
                value: symbolValue,
                category: symbolCategory
            };

            // Basic validation - can be enhanced based on drop zone type
            return dropZone.callbacks.validateDrop ?
                dropZone.callbacks.validateDrop(data) : true;

        } catch (error) {
            return false;
        }
    }

    isLeavingDropZone(e, element) {
        // Check if mouse is actually leaving the drop zone (not just entering a child)
        const relatedTarget = e.relatedTarget;
        return !element.contains(relatedTarget);
    }

    resetDropZones() {
        this.dropZones.forEach(dropZone => {
            dropZone.element.classList.remove('drop-zone', 'drop-valid', 'drop-invalid');
        });
    }

    // Utility methods for enhanced visual feedback
    createVisualFeedback(element, type = 'success') {
        const feedback = document.createElement('div');
        feedback.className = `drop-feedback drop-feedback-${type}`;
        feedback.style.cssText = `
            position: absolute;
            pointer-events: none;
            z-index: 999;
            border-radius: 8px;
            animation: feedback-flash 0.5s ease-out;
        `;

        const rect = element.getBoundingClientRect();
        feedback.style.left = `${rect.left}px`;
        feedback.style.top = `${rect.top}px`;
        feedback.style.width = `${rect.width}px`;
        feedback.style.height = `${rect.height}px`;

        if (type === 'success') {
            feedback.style.boxShadow = '0 0 20px rgba(40, 167, 69, 0.5)';
        } else {
            feedback.style.boxShadow = '0 0 20px rgba(220, 53, 69, 0.5)';
        }

        document.body.appendChild(feedback);

        // Animate and remove
        setTimeout(() => {
            if (feedback.parentNode) {
                feedback.parentNode.removeChild(feedback);
            }
        }, 500);
    }

    // Method to enable/disable drag operations
    setDragEnabled(enabled) {
        const symbolItems = document.querySelectorAll('.symbol-item');
        symbolItems.forEach(item => {
            item.draggable = enabled;
        });
    }
}

// Add feedback animation styles
const dragDropStyles = `
@keyframes feedback-flash {
    0% { opacity: 1; }
    100% { opacity: 0; }
}
`;

// Initialize drag-drop manager
let dragDropManager;
document.addEventListener('DOMContentLoaded', () => {
    // Inject styles
    if (!document.querySelector('style[data-dragdrop-styles]')) {
        const style = document.createElement('style');
        style.setAttribute('data-dragdrop-styles', 'true');
        style.textContent = dragDropStyles;
        document.head.appendChild(style);
    }

    dragDropManager = new DragDropManager();

    // Register canvas as drop zone (after a short delay to ensure canvas is initialized)
    setTimeout(() => {
        const canvasElement = document.getElementById('equation-canvas');
        if (canvasElement && typeof equationCanvas !== 'undefined') {
            dragDropManager.registerDropZone(
                canvasElement,
                {
                    validateDrop: (data) => {
                        // Accept symbols, operators, and functions
                        return ['symbol', 'operator', 'function'].includes(data.type);
                    },
                    onDrop: (e, dropZone, data) => {
                        // The canvas handles the drop through its own event listeners
                        // This is just for visual feedback
                        dragDropManager.createVisualFeedback(dropZone.element, 'success');
                    }
                }
            );
        }
    }, 100);
});
