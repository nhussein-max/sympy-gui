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
    }

    handleGlobalDragStart(e) {
        this.isDragging = true;
        this.draggedElement = e.target;

        // Create custom drag image for better visual feedback
        if (e.target.classList.contains('symbol-item')) {
            this.createDragImage(e.target);
        }

        // Add global dragging class
        document.body.classList.add('dragging-active');
    }

    handleGlobalDragEnd(e) {
        this.isDragging = false;
        this.draggedElement = null;

        // Clean up drag image
        if (this.dragImage && this.dragImage.parentNode) {
            this.dragImage.parentNode.removeChild(this.dragImage);
        }
        this.dragImage = null;

        // Remove global dragging class
        document.body.classList.remove('dragging-active');

        // Reset drop zones
        this.resetDropZones();
    }

    handleGlobalDragOver(e) {
        e.preventDefault(); // Allow drop
    }

    handleGlobalDrop(e) {
        e.preventDefault(); // Prevent default browser behavior
    }

    createDragImage(element) {
        // Create a visual copy of the dragged element
        this.dragImage = element.cloneNode(true);
        this.dragImage.style.position = 'absolute';
        this.dragImage.style.pointerEvents = 'none';
        this.dragImage.style.opacity = '0.8';
        this.dragImage.style.zIndex = '1000';
        this.dragImage.style.transform = 'rotate(5deg)';
        this.dragImage.classList.add('drag-image');

        document.body.appendChild(this.dragImage);

        // Position the drag image
        this.updateDragImagePosition();
    }

    updateDragImagePosition(e = null) {
        if (!this.dragImage) return;

        const mouseX = e ? e.clientX : 0;
        const mouseY = e ? e.clientY : 0;

        this.dragImage.style.left = `${mouseX - 20}px`;
        this.dragImage.style.top = `${mouseY - 20}px`;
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

        dropZone.element.classList.toggle('drop-valid', isValid);
        dropZone.element.classList.toggle('drop-invalid', !isValid);

        if (dropZone.callbacks.onDragOver) {
            dropZone.callbacks.onDragOver(e, dropZone, isValid);
        }
    }

    handleDrop(e, dropZone) {
        e.preventDefault();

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
            const data = JSON.parse(this.draggedElement.dataset.symbolType ?
                JSON.stringify({
                    type: this.draggedElement.dataset.symbolType,
                    value: this.draggedElement.dataset.symbolValue,
                    category: this.draggedElement.dataset.symbolCategory
                }) : '{}'
            );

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
            dropZone.element.className = dropZone.originalClasses;
        });
    }

    // Utility methods for enhanced visual feedback
    createVisualFeedback(element, type = 'success') {
        const feedback = document.createElement('div');
        feedback.className = `drop-feedback drop-feedback-${type}`;
        feedback.style.position = 'absolute';
        feedback.style.pointerEvents = 'none';
        feedback.style.zIndex = '999';

        const rect = element.getBoundingClientRect();
        feedback.style.left = `${rect.left}px`;
        feedback.style.top = `${rect.top}px`;
        feedback.style.width = `${rect.width}px`;
        feedback.style.height = `${rect.height}px`;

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

// Initialize drag-drop manager
let dragDropManager;
document.addEventListener('DOMContentLoaded', () => {
    dragDropManager = new DragDropManager();

    // Register canvas as drop zone
    if (equationCanvas) {
        dragDropManager.registerDropZone(
            document.getElementById('equation-canvas'),
            {
                validateDrop: (data) => {
                    // Basic validation - accept all for now
                    return true;
                },
                onDrop: (e, dropZone, data) => {
                    equationCanvas.addSymbol(data);
                }
            }
        );
    }
});
